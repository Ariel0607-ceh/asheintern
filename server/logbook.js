import { readFile } from "node:fs/promises";
import JSZip from "jszip";
import sharp from "sharp";

const template = new URL("./templates/practical-training-logbook.docx", import.meta.url);
const documentPart = "word/document.xml";
const relationshipsPart = "word/_rels/document.xml.rels";
const inchesInEmu = 914400;
const longDate = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const xmlEntities = { "&": "&amp;", "<": "&lt;", ">": "&gt;" };

function wordText(value = "") {
  return String(value)
    .replace(/[^\u0009\u000A\u000D\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, "")
    .replace(/[&<>]/g, (char) => xmlEntities[char])
    .replace(/\r\n?|\n/g, '</w:t><w:br/><w:t xml:space="preserve">');
}

function displayDay(day) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date}/${month}/${year}`;
}

function photoDrawing(id, width, height) {
  const scale = Math.min((3 * inchesInEmu) / width, (2.5 * inchesInEmu) / height, 9525);
  const cx = Math.round(width * scale);
  const cy = Math.round(height * scale);
  const name = `Activity photo ${id}`;
  return `<w:p><w:pPr><w:spacing w:before="80" w:after="100"/></w:pPr><w:r><w:drawing>
    <wp:inline distT="0" distB="0" distL="0" distR="0">
      <wp:extent cx="${cx}" cy="${cy}"/>
      <wp:docPr id="${id}" name="${name}" descr="Uploaded activity photo"/>
      <a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
        <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture">
          <pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture">
            <pic:nvPicPr><pic:cNvPr id="${id}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr>
            <pic:blipFill><a:blip r:embed="rIdLogbookPhoto${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
            <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>
              <a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
          </pic:pic>
        </a:graphicData>
      </a:graphic>
    </wp:inline></w:drawing></w:r></w:p>`;
}

async function embedActivityPhotos(zip, source, activities, readPhoto) {
  const usedIds = [...source.matchAll(/<wp:docPr\s[^>]*?\bid="(\d+)"/g)]
    .map(([, id]) => Number(id));
  const firstId = Math.max(0, ...usedIds) + 1;
  const photos = activities.flatMap((activity) =>
    activity.photo_paths.map((path) => ({ activityId: activity.activity_id, path })),
  );
  const drawings = new Map();
  const relationships = [];
  for (let start = 0; start < photos.length; start += 4) {
    const converted = await Promise.all(photos.slice(start, start + 4).map(async (photo) => {
      const input = await readPhoto(photo.path);
      return sharp(input, { limitInputPixels: 16_000_000 })
        .autoOrient()
        .resize({ width: 1000, height: 1000, fit: "inside", withoutEnlargement: true })
        .flatten({ background: "#ffffff" })
        .jpeg({ quality: 78 })
        .toBuffer({ resolveWithObject: true });
    }));
    for (const [offset, { data, info }] of converted.entries()) {
      const { activityId } = photos[start + offset];
      const id = firstId + start + offset;
      const path = `media/logbook-photo-${id}.jpg`;
      zip.file("word/" + path, data, { compression: "STORE" });
      relationships.push(`<Relationship Id="rIdLogbookPhoto${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="${path}"/>`);
      const existing = drawings.get(activityId) ?? "";
      drawings.set(activityId, existing + photoDrawing(id, info.width, info.height));
    }
  }
  if (relationships.length) {
    const xml = await zip.file(relationshipsPart).async("string");
    zip.file(relationshipsPart, xml.replace("</Relationships>", relationships.join("") + "</Relationships>"));
  }
  return drawings;
}

export async function exportLogbook(student, attendance, activities, readPhoto) {
  const zip = await JSZip.loadAsync(await readFile(template));
  const source = await zip.file(documentPart).async("string");
  const row = [...source.matchAll(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g)]
    .find(([xml]) => xml.includes("{{DAY}}"))?.[0];
  const bullet = row?.match(/<w:p(?:\s[^>]*)?>(?:(?!<\/w:p>)[\s\S])*?\{\{ENTRY\}\}[\s\S]*?<\/w:p>/)?.[0];
  if (!row || !bullet) throw new Error("Logbook template is missing its activity row.");
  const photos = await embedActivityPhotos(zip, source, activities, readPhoto);

  const days = new Map();
  function add(day, entry, drawings = "") {
    if (!days.has(day)) days.set(day, []);
    days.get(day).push({ entry, drawings });
  }
  for (const record of attendance) {
    const times = [record.check_in && `in ${record.check_in}`, record.check_out && `out ${record.check_out}`]
      .filter(Boolean).join(", ");
    add(record.day, [`Attendance: ${record.status}`, times, record.time_source, record.remarks]
      .filter(Boolean).join(" — "));
  }
  for (const record of activities) {
    add(record.day, `${record.title} (${record.hours_spent} h)\n${record.description}`,
      photos.get(record.activity_id));
  }

  const datedEntries = [...days].sort(([first], [second]) => first.localeCompare(second));
  if (!datedEntries.length)
    datedEntries.push(["", [{ entry: "No records in the selected date range.", drawings: "" }]]);
  const rows = datedEntries.map(([day, entries]) => {
    const dailyRow = entries.some(({ drawings }) => drawings)
      ? row.replace("<w:cantSplit/>", "")
      : row;
    return dailyRow.replace("{{DAY}}", () => day ? displayDay(day) : "")
      .replace(bullet, () => entries.map(({ entry, drawings }) => {
        const paragraph = bullet.replace("{{ENTRY}}", () => wordText(entry));
        return drawings
          ? paragraph.replace(/(<w:pPr>(?:<w:pStyle[^>]*\/>)?)/, "$1<w:keepNext/>") + drawings
          : paragraph;
      }).join(""))
      .replace(/ w14:(?:paraId|textId)="[^"]*"/g, "");
  }).join("");

  const cover = {
    STUDENT_NAME: student.name,
    STUDENT_ID: student.matric_no,
    TRAINING_PERIOD: [student.start_day, student.end_day]
      .map((day) => longDate.format(new Date(day + "T00:00:00Z"))).join(" – "),
    INDUSTRIAL_SUPERVISOR: student.industrial_supervisor,
    ACADEMIC_SUPERVISOR: student.academic_supervisor,
    PROGRAMME: student.programme,
  };
  const document = source
    .replace(/\{\{([A-Z_]+)\}\}/g, (marker, key) =>
      Object.hasOwn(cover, key) ? wordText(cover[key] ?? "") : marker,
    )
    .replace(row, () => rows);
  zip.file(documentPart, document);
  return zip.generateNodeStream({ compression: "DEFLATE", streamFiles: true });
}
