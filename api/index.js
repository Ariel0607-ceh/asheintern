import express from "express";
import helmet from "helmet";
import session from "express-session";
import pgSession from "connect-pg-simple";
import { Passport } from "passport";
import { Strategy } from "passport-local";
import bcrypt from "bcryptjs";
import pg from "pg";
import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { pipeline } from "node:stream/promises";
import { recordAccess } from "../server/access.js";
import { blobRoutes, drainDeletes, readActivityPhoto } from "../server/files.js";
import { exportLogbook } from "../server/logbook.js";

export function createApp(db, store, { loadActivityPhoto = readActivityPhoto, loadAttachment } = {}) {
  const passport = new Passport();
  const app = express();
  const appOrigin = process.env.APP_ORIGIN?.trim().replace(/\/$/, "");
  const origins = new Set([appOrigin].filter(Boolean));
  if (process.env.VERCEL_ENV === "production" && process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add("https://" + process.env.VERCEL_PROJECT_PRODUCTION_URL);
  }
  app.set("trust proxy", 1);
  app.use(helmet(), express.json({ limit: "100kb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    if (
      !["HEAD", "GET"].includes(req.method) &&
      !origins.has(req.headers.origin)
    )
      return res.sendStatus(403);
    next();
  });
  app.use(
    session({
      secret: process.env.SESSION_SECRET,
      store,
      resave: false,
      saveUninitialized: false,
      cookie: {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 8 * 3600000,
      },
    }),
  );
  app.use(passport.initialize(), passport.session());
  passport.serializeUser((user, done) =>
    done(null, { id: user.user_id, version: user.auth_version }),
  );
  passport.deserializeUser(async (identity, done) => {
    const { id, version } =
      typeof identity === "number" ? { id: identity, version: 0 } : identity;
    try {
      done(
        null,
        (
          await db.query(
            "SELECT user_id,name,email,role,qa_account FROM users WHERE user_id=$1 AND auth_version=$2 AND deactivated_at IS NULL",
            [id, version],
          )
        ).rows[0] || false,
      );
    } catch (error) {
      done(error);
    }
  });
  passport.use(
    new Strategy({ usernameField: "email" }, async (email, password, done) => {
      try {
        if (Buffer.byteLength(password) > 72) return done(null, false);
        const user = (
          await db.query(
            "SELECT * FROM users WHERE email=$1 AND deactivated_at IS NULL",
            [email.trim().toLowerCase()],
          )
        ).rows[0];
        done(
          null,
          user && (await bcrypt.compare(password, user.password_hash))
            ? user
            : false,
        );
      } catch (error) {
        done(error);
      }
    }),
  );
  const text = z.string().trim().min(1).max(4000);
  const email = z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase());
  const password = z
    .string()
    .min(1, "Enter a password.")
    .refine((v) => Buffer.byteLength(v) <= 72, "Use a password of 72 UTF-8 bytes or fewer.");
  const date = z.iso.date();
  const status = z.enum(["Present", "Late", "Absent", "Leave"]);
  const activity = z.object({
    date,
    title: text,
    description: text,
    hours_spent: z.coerce.number().positive().max(24),
  });
  async function transaction(fn) {
    const client = await db.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(client);
      await client.query("COMMIT");
      return result;
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }
  function fail(code) {
    throw Object.assign(new Error(), { status: code });
  }
  const digest = (value) => createHash("sha256").update(value).digest("hex");
  const resetToken = z.string().regex(/^[a-f0-9]{64}$/);
  app.use(["/api/login", "/api/signup", "/api/forgot-password", "/api/reset-password", "/api/accept-staff"], async (req, res, next) => {
    const count = await db.query(
      `INSERT INTO auth_limits(key,period,hits) VALUES($1,date_trunc('hour',now()),1)
    ON CONFLICT(key) DO UPDATE SET hits=CASE WHEN auth_limits.period=excluded.period THEN auth_limits.hits+1 ELSE 1 END,period=excluded.period RETURNING hits`,
      [req.path + req.ip],
    );
    if (count.rows[0].hits > 30) return res.sendStatus(429);
    next();
  });
  app.post("/api/login", passport.authenticate("local"), (req, res) =>
    res.json({ ok: true }),
  );
  app.post("/api/forgot-password", async (req, res) => {
    const address = email.parse(req.body?.email);
    const { RESEND_API_KEY, PASSWORD_RESET_FROM } = process.env;
    const resetOrigin = req.get("Origin");
    if (!RESEND_API_KEY || !PASSWORD_RESET_FROM || !resetOrigin) fail(503);
    const started = Date.now();
    const token = randomBytes(32).toString("hex");
    const tokenDigest = digest(token);
    const reservation = await db.query(
      `UPDATE users SET reset_token_digest=$1, reset_expires_at=now()+interval '30 minutes'
       WHERE email=$2 AND deactivated_at IS NULL
       AND (reset_expires_at IS NULL OR reset_expires_at <= now()+interval '25 minutes')
       RETURNING user_id`,
      [tokenDigest, address],
    );
    if (reservation.rowCount) {
      const resetUrl = new URL("/reset-password#" + token, resetOrigin);
      try {
        const delivery = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + RESEND_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from: PASSWORD_RESET_FROM,
            to: [address],
            subject: "Reset your AsheIntern password",
            text: "Open this link within 30 minutes to reset your password:\n\n" +
              resetUrl.href + "\n\nIf you did not request this, you can ignore this email.",
          }),
          signal: AbortSignal.timeout(2800),
        });
        if (!delivery.ok) throw new Error("Email provider rejected the request");
      } catch {
        console.warn("Password reset email delivery failed.");
        await db.query(
          "UPDATE users SET reset_token_digest=NULL, reset_expires_at=NULL WHERE reset_token_digest=$1",
          [tokenDigest],
        );
      }
    }
    await delay(Math.max(0, 3000 - (Date.now() - started)));
    res.sendStatus(204);
  });
  app.post("/api/reset-password", async (req, res) => {
    const values = z.object({ token: resetToken, password }).strict().parse(req.body);
    const tokenDigest = digest(values.token);
    const conditions = "reset_token_digest=$1 AND reset_expires_at>now() AND deactivated_at IS NULL";
    if (!(await db.query("SELECT 1 FROM users WHERE " + conditions, [tokenDigest])).rowCount)
      fail(410);
    const result = await db.query(
      `UPDATE users SET password_hash=$2, auth_version=auth_version+1,
        reset_token_digest=NULL, reset_expires_at=NULL WHERE ${conditions}`,
      [tokenDigest, await bcrypt.hash(values.password, 12)],
    );
    if (!result.rowCount) fail(410);
    res.sendStatus(204);
  });
  app.get("/api/maintenance/storage", async (req, res) => {
    if (
      !process.env.CRON_SECRET ||
      req.get("authorization") !== "Bearer " + process.env.CRON_SECRET
    )
      return res.sendStatus(403);
    await drainDeletes(db);
    res.sendStatus(204);
  });
  app.post("/api/signup", async (req, res) => {
    if (req.user?.role === "staff") fail(403);
    const v = z
      .object({
        name: text,
        email,
        password,
        matric_no: text,
        programme: text,
        start_date: date,
        end_date: date,
      })
      .strict()
      .refine((fields) => fields.end_date >= fields.start_date, {
        path: ["end_date"],
        message: "Choose an end date on or after the internship start.",
      })
      .parse(req.body);
    const hash = await bcrypt.hash(v.password, 12);
    await transaction(async (c) => {
      const owner = (
        await c.query(
          "SELECT user_id FROM users WHERE role='sv_internship' AND deactivated_at IS NULL AND NOT qa_account ORDER BY user_id LIMIT 1",
        )
      ).rows[0];
      if (!owner) fail(503);
      const user = (
        await c.query(
          "INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,'student') RETURNING user_id",
          [v.name, v.email, hash],
        )
      ).rows[0];
      await c.query(
        "INSERT INTO students(user_id,internship_sv_id,matric_no,programme,start_date,end_date) VALUES($1,$2,$3,$4,$5,$6)",
        [
          user.user_id,
          owner.user_id,
          v.matric_no,
          v.programme,
          v.start_date,
          v.end_date,
        ],
      );
    });
    res.sendStatus(201);
  });
  app.post("/api/accept", async (req, res) => {
    if (req.user?.role === "staff") fail(403);
    const v = z
      .object({
        token: z.string().regex(/^[a-f0-9]{64}$/),
        name: text.optional(),
        password: password.optional(),
      })
      .parse(req.body);
    await transaction(async (c) => {
      const invite = (
        await c.query(
          "SELECT i.*,u.qa_account FROM academic_invites i JOIN students s USING(student_id) JOIN users u ON u.user_id=s.user_id WHERE u.deactivated_at IS NULL AND token_digest=$1 AND revoked_at IS NULL AND accepted_at IS NULL AND expires_at>now() FOR UPDATE",
          [digest(v.token)],
        )
      ).rows[0];
      if (!invite) fail(410);
      let supervisor = (
        await c.query("SELECT * FROM users WHERE email=$1", [invite.email])
      ).rows[0];
      if (supervisor) {
        if (
          supervisor.deactivated_at ||
          supervisor.role !== "sv_academic" ||
          supervisor.qa_account !== invite.qa_account ||
          req.user?.user_id !== supervisor.user_id
        )
          fail(403);
      } else {
        if (!v.name || !v.password || req.user) fail(400);
        supervisor = (
          await c.query(
            "INSERT INTO users(name,email,password_hash,role,qa_account) VALUES($1,$2,$3,'sv_academic',$4) RETURNING user_id",
            [v.name, invite.email, await bcrypt.hash(v.password, 12), invite.qa_account],
          )
        ).rows[0];
      }
      await c.query(
        "UPDATE students SET academic_sv_id=$1 WHERE student_id=$2",
        [supervisor.user_id, invite.student_id],
      );
      await c.query(
        "UPDATE academic_invites SET accepted_at=now() WHERE token_digest=$1",
        [digest(v.token)],
      );
    });
    res.sendStatus(204);
  });
  app.post("/api/accept-staff", async (req, res) => {
    if (req.user) fail(403);
    const values = z.object({ token: resetToken, name: text, password }).strict().parse(req.body);
    const tokenDigest = digest(values.token);
    await transaction(async (client) => {
      const invite = await client.query(
        `UPDATE staff_invites SET accepted_at=now()
         FROM users AS supervisor
         WHERE staff_invites.token_digest=$1 AND staff_invites.accepted_at IS NULL
           AND supervisor.user_id=staff_invites.invited_by
           AND supervisor.role='sv_internship' AND supervisor.deactivated_at IS NULL
         RETURNING staff_invites.email, supervisor.qa_account`,
        [tokenDigest],
      );
      if (!invite.rowCount) fail(410);
      await client.query(
        "INSERT INTO users(name,email,password_hash,role,qa_account) VALUES($1,$2,$3,'staff',$4)",
        [values.name, invite.rows[0].email, await bcrypt.hash(values.password, 12), invite.rows[0].qa_account],
      );
    });
    res.sendStatus(204);
  });
  app.use("/api", (req, res, next) =>
    req.user ? next() : res.sendStatus(401),
  );
  app.post("/api/logout", (req, res, next) =>
    req.session.destroy((err) => (err ? next(err) : res.sendStatus(204))),
  );
  app.get("/api/me", (req, res) => res.json(req.user));
  app.use("/api", (req, res, next) => {
    if (req.user.role !== "staff") return next();
    const sopRead = ["GET", "HEAD"].includes(req.method) &&
      /^(?:\/sops|\/files\/sops\/\d+(?:\/\d+)?)\/?$/.test(req.path);
    if (!sopRead) return res.sendStatus(403);
    next();
  });
  app.post("/api/staff-invitations", async (req, res) => {
    if (req.user.role !== "sv_internship") fail(403);
    const recipient = z.object({ email }).strict().parse(req.body).email;
    const token = randomBytes(32).toString("hex");
    const link = new URL("/staff-invite#" + token, req.get("Origin")).href;
    const invite = await db.query(
      `INSERT INTO staff_invites(email,token_digest,invited_by,expires_at)
       SELECT $1,$2,$3,'infinity'::timestamptz
       WHERE NOT EXISTS (SELECT 1 FROM users WHERE email=$1)
       ON CONFLICT(email) DO UPDATE SET token_digest=excluded.token_digest,
         invited_by=excluded.invited_by,expires_at=excluded.expires_at
       WHERE staff_invites.accepted_at IS NULL`,
      [recipient, digest(token), req.user.user_id],
    );
    if (!invite.rowCount) fail(409);
    res.status(201).json({ link });
  });
  app.get("/api/students", async (req, res) => {
    const field = {
      student: "s.user_id",
      sv_academic: "s.academic_sv_id",
      sv_internship: "s.internship_sv_id",
    }[req.user.role];
    res.json(
      (
        await db.query(
          "SELECT s.*,u.name FROM students s JOIN users u USING(user_id) WHERE " +
            field +
            "=$1 AND u.qa_account=$2 ORDER BY u.name",
          [req.user.user_id, req.user.qa_account],
        )
      ).rows,
    );
  });
  app.use("/api/students/:id", async (req, res, next) => {
    const student = (
      await db.query("SELECT s.* FROM students s JOIN users u USING(user_id) WHERE student_id=$1 AND u.qa_account=$2", [
        z.coerce.number().int().positive().parse(req.params.id),
        req.user.qa_account,
      ])
    ).rows[0];
    const access = recordAccess(req.user, student);
    if (access === "none" || (req.method !== "GET" && access !== "edit"))
      fail(403);
    req.student = student;
    next();
  });
  for (const [resource, table, key] of [
    ["activities", "daily_activities", "activity_id"],
    ["attendance", "attendance", "attendance_id"],
  ]) {
    const url = "/api/students/:id/" + resource;
    app.get(url, async (req, res) =>
      res.json(
        (
          await db.query(
            `SELECT t.*,to_char(t.date,'YYYY-MM-DD') AS date, EXISTS(SELECT 1 FROM audit_log a WHERE a.record_type=$2 AND a.record_id=t.${key}) AS edited FROM ${table} t WHERE student_id=$1 ORDER BY t.date DESC,${key} DESC`,
            [req.student.student_id, resource],
          )
        ).rows,
      ),
    );
    for (const method of ["post", "put", "delete"]) {
      app[method](
        url + (method === "post" ? "" : "/:record"),
        async (req, res) => {
          const sid = req.student.student_id;
          await transaction(async (c) => {
            if (method !== "post") {
              const old = (
                await c.query(
                  `SELECT * FROM ${table} WHERE student_id=$1 AND ${key}=$2 FOR UPDATE`,
                  [sid, req.params.record],
                )
              ).rows[0];
              if (!old) fail(404);
              await c.query(
                "INSERT INTO audit_log(actor_id,student_id,record_type,record_id,action,old_value) VALUES($1,$2,$3,$4,$5,$6)",
                [
                  req.user.user_id,
                  sid,
                  resource,
                  req.params.record,
                  method,
                  old,
                ],
              );
              if (method === "delete") {
                await c.query(
                  `DELETE FROM ${table} WHERE student_id=$1 AND ${key}=$2`,
                  [sid, req.params.record],
                );
                return;
              }
            }
            const clock = z
              .string()
              .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/)
              .nullable();
            const v = (
              resource === "activities"
                ? activity
                : z.object({
                    date,
                    status,
                    remarks: z.string().max(4000),
                    check_in: clock,
                    check_out: clock,
                  })
            ).parse(req.body);
            if (resource === "attendance") {
              if (v.status === "Present" || v.status === "Late") {
                const start = v.check_in?.length === 5 ? v.check_in + ":00" : v.check_in;
                v.status = start && start > "09:00:00" ? "Late" : "Present";
              }
              v.time_source = "Manual entry";
            }
            const fields = Object.keys(v),
              values = Object.values(v);
            if (method === "post")
              await c.query(
                `INSERT INTO ${table}(student_id,${fields.join(",")}) VALUES($1,${fields.map((_, i) => "$" + (i + 2)).join(",")})`,
                [sid, ...values],
              );
            else
              await c.query(
                `UPDATE ${table} SET ${fields.map((f, i) => f + "=$" + (i + 3)).join(",")} WHERE student_id=$1 AND ${key}=$2`,
                [sid, req.params.record, ...values],
              );
          });

          res.sendStatus(204);
        },
      );
    }
  }
  app.post("/api/students/:id/clock", async (req, res) => {
    const v = z
      .object({ action: z.enum(["in", "out"]), status: status.optional() })
      .parse(req.body);
    const now = "(now() AT TIME ZONE 'Asia/Kuala_Lumpur')";
    const query =
      v.action === "in"
        ? `INSERT INTO attendance(student_id,date,check_in,status,time_source)
           VALUES($1,${now}::date,${now}::time(0),CASE WHEN ${now}::time(0)>TIME '09:00:00' THEN 'Late' ELSE 'Present' END,'Server clock')`
        : `UPDATE attendance SET check_out=${now}::time(0) WHERE student_id=$1 AND date=${now}::date AND check_in IS NOT NULL AND check_out IS NULL`;
    const result = await db.query(
      query,
      [req.student.student_id],
    );
    if (!result.rowCount) fail(409);
    res.sendStatus(204);
  });
  app.post("/api/students/:id/invite", async (req, res) => {
    const recipient = email.parse(req.body.email),
      token = randomBytes(32).toString("hex");
    const link = new URL("/invite#" + token, req.get("Origin")).href;
    await transaction(async (c) => {
      const activeStudent = await c.query(
        "SELECT student_id FROM students JOIN users USING(user_id) WHERE student_id=$1 AND deactivated_at IS NULL FOR UPDATE",
        [req.student.student_id],
      );
      if (!activeStudent.rowCount) fail(403);
      await c.query(
        "UPDATE academic_invites SET revoked_at=now() WHERE student_id=$1 AND accepted_at IS NULL AND revoked_at IS NULL",
        [req.student.student_id],
      );
      await c.query(
        "INSERT INTO academic_invites(student_id,email,token_digest,expires_at) VALUES($1,$2,$3,now()+interval '72 hours')",
        [req.student.student_id, recipient, digest(token)],
      );
    });
    res.json({ link });
  });
  app.get("/api/students/:id/logbook", async (req, res) => {
    if (req.user.role !== "student") fail(403);
    const range = [
      req.student.student_id,
      date.parse(req.query.from),
      date.parse(req.query.to),
    ];
    if (range[1] > range[2]) fail(400);
    const [details, attendance, activities] = await Promise.all([
      db.query(
        `SELECT s.matric_no, s.programme,
                to_char(s.start_date,'YYYY-MM-DD') AS start_day,
                to_char(s.end_date,'YYYY-MM-DD') AS end_day,
                industry.name AS industrial_supervisor,
                academic.name AS academic_supervisor
         FROM students s
         LEFT JOIN users industry ON industry.user_id=s.internship_sv_id
         LEFT JOIN users academic ON academic.user_id=s.academic_sv_id
         WHERE s.student_id=$1`,
        [req.student.student_id],
      ),
      db.query(
        `SELECT to_char(date,'YYYY-MM-DD') AS day, status, time_source, remarks,
                left(check_in::text,5) AS check_in, left(check_out::text,5) AS check_out
         FROM attendance WHERE student_id=$1 AND date BETWEEN $2 AND $3 ORDER BY date`,
        range,
      ),
      db.query(
        `SELECT a.activity_id, to_char(a.date,'YYYY-MM-DD') AS day, a.title, a.description,
                a.hours_spent,
                ARRAY(SELECT f.pathname FROM attachments f
                      WHERE f.activity_id=a.activity_id AND f.ready
                        AND f.pathname IS NOT NULL AND f.media_type='image/webp'
                      ORDER BY f.attachment_id) AS photo_paths
         FROM daily_activities a WHERE a.student_id=$1 AND a.date BETWEEN $2 AND $3
         ORDER BY a.date, a.activity_id`,
        range,
      ),
    ]);
    if (!details.rowCount) fail(404);
    const docx = await exportLogbook(
      { ...details.rows[0], name: req.user.name },
      attendance.rows,
      activities.rows,
      loadActivityPhoto,
    );
    await pipeline(docx, res.attachment("internship-logbook.docx"));
  });
  app.get("/api/sops", async (req, res) =>
    res.json((await db.query("SELECT * FROM sop WHERE published ORDER BY title")).rows),
  );
  app.use("/api/files", blobRoutes(db, { loadAttachment }));
  app.use(["/api/sops", "/api/users"], (req, res, next) =>
    req.user.role === "sv_internship" ? next() : res.sendStatus(403),
  );
  const procedure = z.object({ title: text, category: text, content: z.string().trim().min(1).max(16000) });
  app.post("/api/sops", async (req, res) => {
    const v = procedure.extend({ draft: z.boolean().optional() }).parse(req.body);
    const result = await db.query(
      "INSERT INTO sop(created_by,title,category,content,published) VALUES($1,$2,$3,$4,$5) RETURNING sop_id",
      [req.user.user_id, v.title, v.category, v.content, !v.draft],
    );
    res.status(201).json(result.rows[0]);
  });
  app.put("/api/sops/:id", async (req, res) => {
    const v = procedure.parse(req.body);
    const result = await db.query(
      "UPDATE sop SET title=$1,category=$2,content=$3,updated_at=now(),published=true WHERE sop_id=$4 AND (published OR created_by=$5)",
      [v.title, v.category, v.content, req.params.id, req.user.user_id],
    );
    if (!result.rowCount) fail(404);
    res.sendStatus(204);
  });
  app.delete("/api/sops/:id", async (req, res) => {
    const result = await db.query("DELETE FROM sop WHERE sop_id=$1 AND (published OR created_by=$2)", [req.params.id, req.user.user_id]);
    if (!result.rowCount) fail(404);
    res.sendStatus(204);
  });
  app.get("/api/users", async (req, res) =>
    res.json(
      (
        await db.query(
          "SELECT user_id,name,email,role,created_at,deactivated_at FROM users WHERE qa_account=$1 ORDER BY deactivated_at IS NOT NULL, name",
          [req.user.qa_account],
        )
      ).rows,
    ),
  );
  app.post("/api/users/:id/deactivate", async (req, res) => {
    if (String(req.user.user_id) === req.params.id) fail(409);
    await transaction(async (c) => {
      const result = await c.query("UPDATE users SET deactivated_at=now() WHERE user_id=$1 AND qa_account=$2 AND deactivated_at IS NULL", [
        req.params.id, req.user.qa_account,
      ]);
      if (!result.rowCount) fail(404);
      await c.query(
        "UPDATE academic_invites SET revoked_at=now() WHERE student_id IN (SELECT student_id FROM students WHERE user_id=$1) AND accepted_at IS NULL AND revoked_at IS NULL",
        [req.params.id],
      );
    });
    res.sendStatus(204);
  });
  app.use((error, req, res, next) => {
    const code =
      error instanceof z.ZodError
        ? 400
        : error.code === "P5001"
          ? 413
          : error.code === "23505"
            ? 409
            : ["23514", "22P02", "22007"].includes(error.code)
              ? 400
              : error.status || 500;
    res.status(code).json({
      fields:
        error instanceof z.ZodError
          ? Object.fromEntries(
              error.issues
                .filter((i) => i.path.length)
                .map((i) => [i.path[0], i.message]),
            )
          : undefined,
      error:
        code === 409
          ? "This change conflicts with an existing record."
          : code === 400
            ? "Check the fields and try again."
            : "Request could not be completed.",
    });
  });
  return app;
}
const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 4,
});
export default createApp(
  pool,
  new (pgSession(session))({ pool, pruneSessionInterval: false }),
);
