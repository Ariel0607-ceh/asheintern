const mediaLine = /^\s*\[Media:[^\]\n]*\]\(#sop-media-(\d+)\)\s*$/;
const stepLine = /^(\d+)[.)]\s+(.*)$/;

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
  return blocks.map(item => {
    const media = item.media.map(id => {
      const file = resolveMedia(id);
      if (!file) return "";
      const label = file.filename.replace(/[\[\]\\\r\n]/g, " ");
      return `[Media: ${label}](#sop-media-${file.attachment_id})`;
    }).filter(Boolean);
    const content = [item.text.trimEnd(), ...media].filter(Boolean).join("\n\n");
    if (item.kind !== "step") return content;
    const prefix = `${++step}. `;
    const lines = content.split("\n");
    return prefix + lines.shift() + lines.map(line => `\n${line ? " ".repeat(prefix.length) + line : ""}`).join("");
  }).filter(Boolean).join("\n\n");
}
