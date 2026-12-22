const mediaLine = /^\s*\[Media:[^\]\n]*\]\(#sop-media-(\d+)\)\s*$/;
const stepLine = /^(\d+)[.)]\s+(.*)$/;
const blockIndex = /\n\n<!-- asheintern:sop-blocks:v1 ([st]:\d+(?:,[st]:\d+)*) -->$/;

function block(kind, lines) {
  const media = [];
  let text = lines.join("\n").trimEnd();
  // Only extract trailing references so older mixed Markdown retains its order.
  while (text) {
    const lastBreak = text.lastIndexOf("\n");
    const match = text.slice(lastBreak + 1).match(mediaLine);
    if (!match) break;
    media.unshift(match[1]);
    text = lastBreak < 0 ? "" : text.slice(0, lastBreak).trimEnd();
  }
  return { kind, text, media };
}

export function readSopBlocks(content) {
  if (!content) return [{ kind: "step", text: "", media: [] }];
  const indexed = content.match(blockIndex);
  if (indexed) {
    const source = content.slice(0, indexed.index);
    const entries = indexed[1].split(",");
    let offset = 0;
    const blocks = [];
    for (const entry of entries) {
      const [kind, size] = entry.split(":");
      const length = Number(size);
      const segment = source.slice(offset, offset + length);
      if (!Number.isSafeInteger(length) || length < 1 || segment.length !== length) break;
      let lines = segment.split("\n");
      if (kind === "s") {
        const match = lines[0].match(stepLine);
        if (!match) break;
        const indent = lines[0].length - match[2].length;
        lines = [match[2], ...lines.slice(1).map(line => line.slice(indent))];
      }
      blocks.push(block(kind === "s" ? "step" : "text", lines));
      offset += length;
      if (offset < source.length && source.slice(offset, offset + 2) === "\n\n") offset += 2;
    }
    if (blocks.length === entries.length && offset === source.length) return blocks;
  }
  const lines = content.split(/\r?\n/);
  const blocks = [];
  let current = [], indent = 0;
  for (const line of lines) {
    const match = line.match(stepLine);
    if (match) {
      if (current.length) blocks.push(block(indent ? "step" : "text", current));
      indent = line.length - match[2].length;
      current = [match[2]];
    } else if (indent && line.trim() && !line.startsWith(" ".repeat(indent))) {
      // Mixed or unusual Markdown remains an editable text section, intact.
      return [block("text", lines)];
    } else {
      current.push(indent ? line.slice(indent) : line);
    }
  }
  if (current.length) blocks.push(block(indent ? "step" : "text", current));
  return blocks.filter(item => item.text.trim() || item.media.length);
}

export function writeSopBlocks(blocks, resolveMedia) {
  let step = 0;
  const sections = blocks.map(item => {
    const media = item.media.map(id => {
      const file = resolveMedia(id);
      if (!file) return "";
      const label = file.filename.replace(/[\[\]\\\r\n]/g, " ");
      return `[Media: ${label}](#sop-media-${file.attachment_id})`;
    }).filter(Boolean);
    const content = [item.text.trimEnd(), ...media].filter(Boolean).join("\n\n");
    if (!content.trim()) return null;
    if (item.kind !== "step") return { kind: "t", content };
    const prefix = `${++step}. `;
    const lines = content.split("\n");
    return { kind: "s", content: prefix + lines.shift() + lines.map(line => `\n${line ? " ".repeat(prefix.length) + line : ""}`).join("") };
  }).filter(Boolean);
  if (!sections.length) return "";
  sections[0].content = sections[0].content.trimStart();
  sections.at(-1).content = sections.at(-1).content.trimEnd();
  const body = sections.map(section => section.content).join("\n\n");
  // Older procedures remain readable as Markdown. Only mixed sections and a
  // numbered list inside a text section require explicit boundaries on reopen.
  const needsIndex = sections.some(section => section.kind === "t") &&
    (sections.length > 1 || sections.some(section => /^\d+[.)]\s+/m.test(section.content)));
  return needsIndex ? `${body}\n\n<!-- asheintern:sop-blocks:v1 ${sections.map(section => `${section.kind}:${section.content.length}`).join(",")} -->` : body;
}
