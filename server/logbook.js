import { readFile } from "node:fs/promises";
import JSZip from "jszip";

const template = new URL("./templates/practical-training-logbook.docx", import.meta.url);
const documentPart = "word/document.xml";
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

export async function exportLogbook(student, attendance, activities) {
  const zip = await JSZip.loadAsync(await readFile(template));
  const source = await zip.file(documentPart).async("string");
  const row = [...source.matchAll(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g)]
    .find(([xml]) => xml.includes("{{DAY}}"))?.[0];
  const bullet = row?.match(/<w:p(?:\s[^>]*)?>(?:(?!<\/w:p>)[\s\S])*?\{\{ENTRY\}\}[\s\S]*?<\/w:p>/)?.[0];
  if (!row || !bullet) throw new Error("Logbook template is missing its activity row.");

  const days = new Map();
  function add(day, entry) {
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(entry);
  }
  for (const record of attendance) {
    const times = [record.check_in && `in ${record.check_in}`, record.check_out && `out ${record.check_out}`]
      .filter(Boolean).join(", ");
    add(record.day, [`Attendance: ${record.status}`, times, record.time_source, record.remarks]
      .filter(Boolean).join(" — "));
  }
  for (const record of activities) {
    add(record.day, `${record.title} (${record.hours_spent} h)\n${record.description}`);
  }

  const datedEntries = [...days].sort(([first], [second]) => first.localeCompare(second));
  if (!datedEntries.length) datedEntries.push(["", ["No records in the selected date range."]]);
  const rows = datedEntries.map(([day, entries]) =>
    row.replace("{{DAY}}", () => day ? displayDay(day) : "")
      .replace(bullet, () => entries.map((entry) =>
        bullet.replace("{{ENTRY}}", () => wordText(entry))
      ).join(""))
      .replace(/ w14:(?:paraId|textId)="[^"]*"/g, ""),
  ).join("");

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
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}
