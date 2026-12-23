import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { randomBytes } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";
import request from "supertest";
import bcrypt from "bcryptjs";
import session from "express-session";
import JSZip from "jszip";
import sharp from "sharp";
import { createApp } from "../api/index.js";
import { drainDeletes } from "../server/files.js";

function readDownload(response, callback) {
  const chunks = [];
  response.on("data", (chunk) => chunks.push(chunk));
  response.on("end", () => callback(null, Buffer.concat(chunks)));
  response.on("error", callback);
}

test("authenticated student and supervisor workflows on isolated PostgreSQL", async (t) => {
  process.env.APP_ORIGIN = "http://localhost";
  process.env.VERCEL_ENV = "production";
  process.env.VERCEL_PROJECT_PRODUCTION_URL = "asheintern.example.test";
  process.env.SESSION_SECRET = randomBytes(32).toString("hex");
  const database = new PGlite();
  t.after(() => database.close());
  await database.exec(
    await readFile(
      new URL("../db/migrations/001_workspace.sql", import.meta.url),
      "utf8",
    ),
  );
  await database.exec(
    await readFile(
      new URL("../db/migrations/002_review.sql", import.meta.url),
      "utf8",
    ),
  );
  await database.exec(
    await readFile(
      new URL("../db/migrations/003_password_recovery.sql", import.meta.url),
      "utf8",
    ),
  );
  await database.exec(
    await readFile(new URL("../db/migrations/004_staff_invites.sql", import.meta.url), "utf8"),
  );
  await database.exec(await readFile(new URL("../db/migrations/005_test_accounts_and_storage_budget.sql", import.meta.url), "utf8"));
  await database.exec(await readFile(new URL("../db/migrations/006_archive_legacy_logbook_fixture.sql", import.meta.url), "utf8"));
  await database.exec(await readFile(new URL("../db/migrations/007_sop_upload_drafts.sql", import.meta.url), "utf8"));
  const db = {
    query: async (sql, args) => {
      const r = await database.query(sql, args);
      return { ...r, rowCount: r.affectedRows || r.rows.length };
    },
    connect: async () => db,
    release() {},
  };
  const photos = new Map();
  const mediaFixtures = new Map([
    ["preview-image", Buffer.from("sample image")],
    ["preview-video", Buffer.from("0123456789abcdef")],
  ]);
  const loadedPaths = [];
  const app = createApp(db, new session.MemoryStore(), {
    loadActivityPhoto: async (path) => {
      loadedPaths.push(path);
      assert(photos.has(path), "Only ready photos in the student's date range may be requested");
      return photos.get(path);
    },
    loadAttachment: async (path, options) => {
      const media = mediaFixtures.get(path);
      if (!media) return null;
      const range = options.headers?.Range?.match(/^bytes=(\d+)-(\d+)$/);
      const bytes = range ? media.subarray(Number(range[1]), Number(range[2]) + 1) : media;
      const headers = new Headers({ "content-length": String(bytes.length) });
      if (range) headers.set("content-range", `bytes ${range[1]}-${range[2]}/${media.length}`);
      return { headers, stream: new Response(bytes).body };
    },
  });
  const agents = {};
  const password = randomBytes(24).toString("hex"),
    hash = await bcrypt.hash(password, 4);
  for (const [i, role] of [
    "sv_internship",
    "sv_academic",
    "student",
    "student",
    "sv_academic",
  ].entries()) {
    const email = "account" + i + "@example.test";
    await db.query(
      "INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4)",
      [role, email, hash, role],
    );
    agents[i] = request.agent(app);
    await agents[i]
      .post("/api/login")
      .set("Origin", process.env.APP_ORIGIN)
      .send({ email, password })
      .expect(200);
  }
  await database.exec(
    "INSERT INTO students(user_id,academic_sv_id,internship_sv_id,matric_no,programme,start_date,end_date) VALUES(3,2,1,'T1','Test','2026-01-01','2026-12-31'),(4,5,1,'T2','Test','2026-01-01','2026-12-31')",
  );
  const [owner, academic, student, other, unlinked] = Object.values(agents);
  const action = (agent, path, body, method = "post") =>
    agent[method]("/api/" + path)
      .set("Origin", process.env.APP_ORIGIN)
      .send(body);
  const base = "students/1/";
  await request(app).get("/api/me").expect(401);
  for (const agent of [other, unlinked])
    await agent.get("/api/" + base + "attendance").expect(403);
  for (const agent of [student, academic, owner])
    await agent.get("/api/" + base + "attendance").expect(200);
  for (const agent of [academic, owner])
    await action(agent, base + "clock", {
      action: "in",
      status: "Late",
    }).expect(403);
  await action(student, base + "clock", {
    action: "in",
    status: "Late",
  }).expect(204);
  await action(student, base + "clock", {
    action: "out",
    status: "Late",
  }).expect(204);
  const clockRecord = (await student.get("/api/" + base + "attendance").expect(200)).body.find(row => row.time_source === "Server clock");
  assert.equal(clockRecord.status, clockRecord.check_in > "09:00:00" ? "Late" : "Present");
  const entry = {
    date: "2026-12-11",
    title: "Order review",
    description: "Read procedure & checked <items>\nFollow-up",
    hours_spent: 1,
  };
  await action(student, base + "activities", entry).expect(204);
  await action(
    student,
    base + "activities/1",
    { ...entry, hours_spent: 2 },
    "put",
  ).expect(204);
  assert.equal(
    (await academic.get("/api/" + base + "activities")).body[0].edited,
    true,
  );
  const logbook = await student
    .get("/api/" + base + "logbook?from=2026-01-01&to=2026-12-31")
    .buffer(true)
    .parse(readDownload)
    .expect("Content-Type", /wordprocessingml\.document/)
    .expect("Content-Disposition", /internship-logbook\.docx/)
    .expect(200);
  const document = await (await JSZip.loadAsync(logbook.body)).file("word/document.xml").async("string");
  const text = [...document.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>/g)]
    .map(([, value]) => value).join("");
  assert.match(text, /PRACTICAL TRAINING LOG BOOK/);
  assert.match(text, /SIGNATURE OF THE INDUSTRIAL SUPERVISOR/);
  assert.match(document, /Order review \(2\.00 h\)/);
  assert.match(document, /Read procedure &amp; checked &lt;items&gt;<\/w:t><w:br\/>/);
  assert.doesNotMatch(document, /\{\{[A-Z_]+\}\}/);
  await academic.get("/api/" + base + "logbook").expect(403);
  await owner.get("/api/" + base + "logbook").expect(403);
  await other.get("/api/" + base + "logbook").expect(403);
  for (const agent of [student, academic]) {
    await action(agent, "sops", {}).expect(403);
    await agent.get("/api/users").expect(403);
  }
  await action(owner, "sops", {
    title: "Orders",
    category: "Admin",
    content: "Check order",
  }).expect(201);
  for (const agent of [student, academic, owner])
    await agent.get("/api/sops").expect(200);
  await action(academic, "files/sops/1/grant", {}).expect(403);
  await other.get("/api/files/activities/1").expect(403);
  await action(owner, "files/sops/1/link", {
    url: "https://example.test/video",
  }).expect(201);
  await action(owner, "files/sops/1/link", {
    url: "https://example.test/guide", label: "Reference guide",
  }).expect(201);
  await action(owner, "files/sops/1/link", { url: "javascript:alert(1)", label: "Unsafe" }).expect(400);
  await db.query("INSERT INTO users(name,email,password_hash,role,qa_account,deactivated_at) VALUES('Archived test','archive-qa@example.test',$1,'staff',true,now())", [hash]);
  assert(!(await owner.get("/api/users").expect(200)).body.some(u => u.email === "archive-qa@example.test"));
  const staffEmail = "new-staff@example.test";
  const staffPassword = "!";
  const productionOrigin = "https://asheintern.example.test";
  const staffAction = (...args) => action(...args)
    .set("Origin", productionOrigin)
    .set("X-Forwarded-For", "192.0.2.3");
  for (const agent of [student, academic, request(app)]) {
    await staffAction(agent, "staff-invitations", { email: staffEmail })
      .expect(agent === student || agent === academic ? 403 : 401);
  }
  await staffAction(owner, "staff-invitations", { email: "account0@example.test" }).expect(409);
  const firstStaffInvite = await staffAction(owner, "staff-invitations", { email: staffEmail }).expect(201);
  const latestStaffInvite = await staffAction(owner, "staff-invitations", { email: staffEmail.toUpperCase() }).expect(201);
  assert.equal((await db.query("SELECT expires_at::text AS expiry FROM staff_invites WHERE email=$1", [staffEmail])).rows[0].expiry, "infinity");
  assert.equal(new URL(latestStaffInvite.body.link).origin, productionOrigin);
  const staffDetails = { name: "Dummy staff", password: staffPassword };
  const acceptStaff = { ...staffDetails, token: new URL(latestStaffInvite.body.link).hash.slice(1) };
  await staffAction(request(app), "accept-staff", {
    ...staffDetails, token: new URL(firstStaffInvite.body.link).hash.slice(1),
  }).expect(410);
  await staffAction(request(app), "accept-staff", { ...acceptStaff, role: "sv_internship" }).expect(400);
  await db.query("UPDATE staff_invites SET expires_at=now()-interval '30 days' WHERE email=$1", [staffEmail]);
  await staffAction(request(app), "accept-staff", acceptStaff).expect(204);
  await staffAction(request(app), "accept-staff", acceptStaff).expect(410);
  const staff = request.agent(app);
  await staffAction(staff, "login", { email: staffEmail, password: staffPassword }).expect(200);
  assert.equal((await staff.get("/api/me").expect(200)).body.role, "staff");
  assert.equal((await staff.get("/api/sops").expect(200)).body[0].title, "Orders");
  const draft = (await action(owner, "sops", {
    title: "Draft procedure", category: "Admin", content: "1. Check order", draft: true,
  }).expect(201)).body.sop_id;
  assert(!(await staff.get("/api/sops").expect(200)).body.some(sop => sop.sop_id === draft));
  await staff.get(`/api/files/sops/${draft}`).expect(404);
  const draftLink = (await action(owner, `files/sops/${draft}/link`, { url: "https://example.test/guide", label: "Guide" }).expect(201)).body.attachment_id;
  await action(owner, `sops/${draft}`, { title: "Draft procedure", category: "Admin", content: `1. Check order\n\n   [Media: Guide](#sop-media-${draftLink})` }, "put").expect(204);
  assert((await staff.get("/api/sops").expect(200)).body.some(sop => sop.sop_id === draft));
  assert((await staff.get(`/api/files/sops/${draft}`).expect(200)).body.some(file => file.attachment_id === draftLink));
  await action(owner, `sops/${draft}`, {}, "delete").expect(204);
  const sopLinks = (await staff.get("/api/files/sops/1").expect(200)).body;
  assert(sopLinks.some(link => link.video_url === "https://example.test/video"));
  assert(sopLinks.some(link => link.filename === "Reference guide" && link.video_url === "https://example.test/guide"));
  const previewIds = {};
  for (const [path, type] of [["preview-image", "image/webp"], ["preview-video", "video/webm"]]) {
    previewIds[path] = (await db.query(
      "INSERT INTO attachments(sop_id,uploaded_by,pathname,filename,media_type,size_bytes,ready) VALUES(1,1,$1,$1,$2,$3,true) RETURNING attachment_id",
      [path, type, mediaFixtures.get(path).length],
    )).rows[0].attachment_id;
  }
  const imagePath = `/api/files/sops/1/${previewIds["preview-image"]}`;
  const videoPath = `/api/files/sops/1/${previewIds["preview-video"]}?preview=1`;
  assert((await staff.get("/api/files/sops/1").expect(200)).body.some(file => file.media_type === "video/webm"));
  await staff.get(imagePath + "?preview=1").expect("Content-Type", "image/webp").expect("Content-Disposition", "inline").expect(200);
  await staff.get(imagePath).expect("Content-Disposition", /attachment/).expect(200);
  await staff.head(videoPath).expect("Content-Length", "16").expect("Accept-Ranges", "bytes").expect(200);
  const partial = await staff.get(videoPath).set("Range", "bytes=2-5").buffer(true).parse(readDownload)
    .expect("Content-Range", "bytes 2-5/16").expect("Content-Length", "4").expect("Accept-Ranges", "bytes").expect(206);
  assert.equal(partial.body.toString(), "2345");
  await staff.get(videoPath).set("Range", "bytes=-3").expect("Content-Range", "bytes 13-15/16").expect(206);
  await staff.get(videoPath).set("Range", "bytes=16-").expect("Content-Range", "bytes */16").expect(416);
  await request(app).get(imagePath + "?preview=1").expect(401);
  await request(app).get(videoPath).set("Range", "bytes=0-1").expect(401);
  await staff.get(`/api/files/sops/999/${previewIds["preview-image"]}?preview=1`).expect(404);
  await db.query("DELETE FROM attachments WHERE pathname IN ('preview-image','preview-video')");
  await db.query("UPDATE blob_deletions SET retry_after=now() WHERE pathname IN ('preview-image','preview-video')");
  await drainDeletes(db, async () => {});
  await staff.head("/api/files/sops/1").expect(200);
  await request(app).get("/api/files/sops/1").expect(401);
  for (const path of ["students", base + "attendance", base + "activities", base + "logbook", "files/activities/1", "users"])
    await staff.get("/api/" + path).expect(403);
  for (const [method, path] of [["post", "sops"], ["put", "sops/1"], ["delete", "sops/1"], ["post", "files/sops/1/link"], ["post", "staff-invitations"]])
    await staffAction(staff, path, {}, method).expect(403);
  for (const [filename, type, max] of [["large.pdf", "application/pdf", 5], ["large.mp4", "video/mp4", 10], ["large.webm", "video/webm", 10], ["large.webp", "image/webp", 2]]) {
    await action(owner, "files/sops/1/grant", { filename, type, size: max * 1024 ** 2 + 1 }).expect(400);
  }
  const registration = {
    name: "Future student",
    email: "new@example.test",
    password,
    matric_no: "T3",
    programme: "Training",
    start_date: "2026-12-01",
    end_date: "2027-01-31",
  };
  await action(request(app), "signup", {
    ...registration,
    role: "sv_internship",
  }).expect(400);
  await action(request(app), "signup", registration).expect(201);
  await action(request(app), "signup", registration).expect(409);
  const fresh = await action(other, "students/2/invite", {
    email: "new-academic@example.test",
  }).set("Origin", productionOrigin).expect(200);
  assert.equal(new URL(fresh.body.link).origin, productionOrigin);
  await action(request(app), "accept", {
    token: fresh.body.link.split("#")[1],
    name: "New academic",
    password,
  }).expect(204);
  const expired = await action(other, "students/2/invite", {
    email: "expired@example.test",
  }).expect(200);
  await db.query(
    "UPDATE academic_invites SET expires_at=now()-interval '1 hour' WHERE email='expired@example.test'",
  );
  await action(request(app), "accept", {
    token: expired.body.link.split("#")[1],
    name: "Expired",
    password,
  }).expect(410);
  await action(student, base + "activities/1", {}, "delete").expect(204);
  assert.equal(
    (
      await db.query(
        "SELECT action FROM audit_log WHERE record_type='activities' ORDER BY audit_id",
      )
    ).rows.at(-1).action,
    "delete",
  );
  const invite = await action(student, base + "invite", {
    email: "account4@example.test",
  }).expect(200);
  const token = invite.body.link.split("#")[1];
  await action(unlinked, "accept", { token }).expect(204);
  await action(unlinked, "accept", { token }).expect(410);
  await academic.get("/api/" + base + "attendance").expect(403);
  await unlinked.get("/api/" + base + "attendance").expect(200);
  const pending = await action(student, base + "invite", {
    email: "pending@example.test",
  }).expect(200);
  const manual = {
    date: "2020-01-01",
    status: "Late",
    remarks: "",
    check_in: "09:00",
    check_out: null,
  };
  await action(student, base + "attendance", manual).expect(204);
  await action(student, base + "attendance", { ...manual, date: "2020-01-02", status: "Present", check_in: "09:00:01" }).expect(204);
  await action(student, base + "attendance", { ...manual, date: "2020-01-03", status: "Present", check_in: "08:59" }).expect(204);
  await action(student, base + "attendance", { ...manual, date: "2020-01-04", status: "Leave", check_in: null }).expect(204);
  const history = (
    await unlinked.get("/api/" + base + "attendance").expect(200)
  ).body;
  assert.equal(
    history.find((r) => r.date === manual.date).time_source,
    "Manual entry",
  );
  assert.ok(history.some((r) => r.time_source === "Server clock"));
  assert.equal(history.find(r => r.date === "2020-01-01").status, "Present");
  assert.equal(history.find(r => r.date === "2020-01-02").status, "Late");
  assert.equal(history.find(r => r.date === "2020-01-03").status, "Present");
  assert.equal(history.find(r => r.date === "2020-01-04").status, "Leave");
  const reserve =
    "INSERT INTO attachments(sop_id,uploaded_by,pathname,filename,media_type,size_bytes) VALUES(1,1,$1,'sample.mp4','video/mp4',$2)";
  for (let i = 0; i < 5; i++)
    await db.query(reserve, ["fixture-" + i, 50 * 1024 ** 2]);
  await assert.rejects(db.query(reserve, ["over-budget", 1]), {
    code: "P5001",
  });
  await db.query(
    "UPDATE attachments SET reserved_at=now()-interval '2 hours' WHERE pathname IS NOT NULL",
  );
  await drainDeletes(db, async () => {
    throw Error("Temporary provider failure");
  });
  assert.equal((await db.query("SELECT * FROM blob_deletions")).rows.length, 5);
  await assert.rejects(db.query(reserve, ["still-over-budget", 1]), {
    code: "P5001",
  });
  await db.query("UPDATE blob_deletions SET retry_after=now()");
  await drainDeletes(db, async () => {});
  await db.query(reserve, ["recovered", 1]);
  const projectReserve = "INSERT INTO attachments(sop_id,uploaded_by,pathname,filename,media_type,size_bytes) VALUES(1,$1,$2,'project.mp4','video/mp4',$3)";
  for (const [userId, size] of [[1, 250 * 1024 ** 2 - 1], [2, 250 * 1024 ** 2], [3, 250 * 1024 ** 2]]) {
    await db.query(projectReserve, [userId, "project-quota-" + userId, size]);
  }
  await assert.rejects(db.query(projectReserve, [4, "over-project-budget", 1]), { code: "P5001" });
  await db.query("DELETE FROM attachments WHERE pathname LIKE 'project-quota-%'");
  await db.query("UPDATE blob_deletions SET retry_after=now() WHERE pathname LIKE 'project-quota-%'");
  await drainDeletes(db, async () => {});
  const photoFixtures = [
    { studentId: 1, day: "2026-12-11", title: "First photographed activity", paths: ["red", "green"] },
    { studentId: 1, day: "2026-12-11", title: "Second photographed activity", paths: ["blue", "pending"] },
    { studentId: 1, day: "2026-12-12", title: "Outside selected dates", paths: ["outside"] },
    { studentId: 2, day: "2026-12-11", title: "Another student's activity", paths: ["unrelated"] },
  ];
  for (const {studentId, day, title, paths} of photoFixtures) {
    const { rows: [activity] } = await db.query(
      "INSERT INTO daily_activities(student_id,date,title,description,hours_spent) VALUES($1,$2,$3,'Test',1) RETURNING activity_id",
      [studentId, day, title],
    );
    for (const path of paths) {
      await db.query(
        `INSERT INTO attachments(activity_id,uploaded_by,pathname,filename,media_type,size_bytes,ready)
         VALUES($1,3,$2,'test.webp','image/webp',100,$3)`,
        [activity.activity_id, path, path !== "pending"],
      );
    }
  }
  for (const background of ["red", "green", "blue"]) {
    photos.set(background, await sharp({
      create: { width: 32, height: 24, channels: 3, background },
    }).webp().toBuffer());
  }
  const illustrated = await student
    .get("/api/" + base + "logbook?from=2026-12-11&to=2026-12-11")
    .buffer(true).parse(readDownload).expect(200);
  assert.deepEqual(loadedPaths, ["red", "green", "blue"]);
  const illustratedDocx = await JSZip.loadAsync(illustrated.body);
  const illustratedXml = await illustratedDocx.file("word/document.xml").async("string");
  const parts = illustratedXml.split(/First photographed activity|Second photographed activity/);
  assert.equal(parts.length, 3);
  assert.equal([...parts[1].matchAll(/r:embed="rIdLogbookPhoto\d+"/g)].length, 2);
  assert.equal([...parts[2].matchAll(/r:embed="rIdLogbookPhoto\d+"/g)].length, 1);
  const targets = await illustratedDocx.file("word/_rels/document.xml.rels").async("string");
  for (const [, imageId] of illustratedXml.matchAll(/r:embed="rIdLogbookPhoto(\d+)"/g)) {
    const target = `media/logbook-photo-${imageId}.jpg`;
    assert(targets.includes(`Target="${target}"`));
    const image = await illustratedDocx.file("word/" + target).async("nodebuffer");
    assert.equal((await sharp(image).metadata()).format, "jpeg");
  }
  await action(owner, "users/3/deactivate", {}).expect(204);
  await action(request(app), "accept", {
    token: pending.body.link.split("#")[1],
    name: "Pending",
    password,
  }).expect(410);
  await student.get("/api/me").expect(401);

  const delivered = new Map();
  t.mock.method(globalThis, "fetch", async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    const message = JSON.parse(options.body);
    const origin = message.to[0] === staffEmail ? productionOrigin : process.env.APP_ORIGIN;
    assert(message.text.includes(origin + "/reset-password#"));
    delivered.set(message.to[0], message.text.match(/reset-password#([a-f0-9]{64})/)[1]);
    return new Response(null, { status: 200 });
  });
  process.env.RESEND_API_KEY = "test-email-key";
  process.env.PASSWORD_RESET_FROM = "test@example.test";
  t.after(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.PASSWORD_RESET_FROM;
  });
  await Promise.all(
    [0, 1, 3].map((index) =>
      action(request(app), "forgot-password", { email: "account" + index + "@example.test" }).expect(204),
    ).concat(action(request(app), "forgot-password", { email: "unknown@example.test" }).expect(204)),
  );
  await staffAction(request(app), "forgot-password", { email: staffEmail }).expect(204);
  assert.equal(delivered.size, 4);
  await staffAction(request(app), "reset-password", { token: delivered.get(staffEmail), password: "é" }).expect(204);
  await staff.get("/api/me").expect(401);
  await staffAction(staff, "login", { email: staffEmail, password: "é" }).expect(200);
  const newPassword = randomBytes(24).toString("hex");
  for (const index of [0, 1, 3]) {
    const email = "account" + index + "@example.test";
    const token = delivered.get(email);
    await action(request(app), "reset-password", { token, password: newPassword }).expect(204);
    await action(request(app), "reset-password", { token, password: newPassword }).expect(410);
    await agents[index].get("/api/me").expect(401);
    await action(request(app), "login", { email, password }).expect(401);
    await action(request(app), "login", { email, password: newPassword }).expect(200);
  }
});
