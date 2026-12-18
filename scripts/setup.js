import pg from "pg";
import bcrypt from "bcryptjs";
import { readFile } from "node:fs/promises";

const client = new pg.Client({
  connectionString:
    process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL,
});
if (!process.env.MIGRATION_DATABASE_URL && !process.env.DATABASE_URL)
  throw Error("Set DATABASE_URL in .env.local.");
await client.connect();
try {
  await client.query("BEGIN");
  await client.query("SELECT pg_advisory_xact_lock(946512)");
  await client.query(
    "CREATE TABLE IF NOT EXISTS migrations(version integer PRIMARY KEY)",
  );
  if (
    !(await client.query("SELECT 1 FROM migrations WHERE version=1")).rowCount
  ) {
    const sql = await readFile(
      new URL("../db/migrations/001_workspace.sql", import.meta.url),
      "utf8",
    );
    await client.query(
      sql.replace(/^BEGIN;\s*/, "").replace(/COMMIT;\s*$/, ""),
    );
    await client.query("INSERT INTO migrations VALUES(1)");
  }
  if (
    !(await client.query("SELECT 1 FROM migrations WHERE version=2")).rowCount
  ) {
    await client.query(
      await readFile(
        new URL("../db/migrations/002_review.sql", import.meta.url),
        "utf8",
      ),
    );
    await client.query("INSERT INTO migrations VALUES(2)");
  }
  if (
    !(await client.query("SELECT 1 FROM migrations WHERE version=3")).rowCount
  ) {
    await client.query(
      await readFile(
        new URL("../db/migrations/003_password_recovery.sql", import.meta.url),
        "utf8",
      ),
    );
    await client.query("INSERT INTO migrations VALUES(3)");
  }
  if (
    !(await client.query("SELECT 1 FROM migrations WHERE version=4")).rowCount
  ) {
    await client.query(
      await readFile(
        new URL("../db/migrations/004_staff_invites.sql", import.meta.url),
        "utf8",
      ),
    );
    await client.query("INSERT INTO migrations VALUES(4)");
  }
  if (!(await client.query("SELECT 1 FROM migrations WHERE version=5")).rowCount) {
    await client.query(await readFile(new URL("../db/migrations/005_test_accounts_and_storage_budget.sql", import.meta.url), "utf8"));
    await client.query("INSERT INTO migrations VALUES(5)");
  }
  if (!(await client.query("SELECT 1 FROM migrations WHERE version=6")).rowCount) {
    await client.query(await readFile(new URL("../db/migrations/006_archive_legacy_logbook_fixture.sql", import.meta.url), "utf8"));
    await client.query("INSERT INTO migrations VALUES(6)");
  }
  if (process.argv.includes("--seed")) {
    const ids = {};
    for (const role of ["sv_internship", "sv_academic", "student"]) {
      const prefix = "SEED_" + role.toUpperCase() + "_";
      const [name, email, password] = ["NAME", "EMAIL", "PASSWORD"].map(
        (k) => process.env[prefix + k],
      );
      if (
        !name ||
        !email ||
        !password ||
        Buffer.byteLength(password) > 72
      )
        throw Error("Check seed configuration for " + role);
      const address = email.trim().toLowerCase();
      await client.query(
        "INSERT INTO users(name,email,password_hash,role) VALUES($1,$2,$3,$4) ON CONFLICT(email) DO NOTHING",
        [name, address, await bcrypt.hash(password, 12), role],
      );
      const existing = (
        await client.query("SELECT user_id,role FROM users WHERE email=$1", [
          address,
        ])
      ).rows[0];
      if (existing.role !== role)
        throw Error("Seed email already belongs to another role.");
      ids[role] = existing.user_id;
    }
    await client.query(
      "INSERT INTO students(user_id,academic_sv_id,internship_sv_id,matric_no,programme,start_date,end_date) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(user_id) DO NOTHING",
      [
        ids.student,
        ids.sv_academic,
        ids.sv_internship,
        ...["MATRIC_NO", "PROGRAMME", "START_DATE", "END_DATE"].map(
          (k) => process.env["SEED_STUDENT_" + k],
        ),
      ],
    );
  }
  await client.query("COMMIT");
} catch (error) {
  await client.query("ROLLBACK");
  throw Error("Setup failed. Check the database and seed configuration.", {
    cause: new Error(error.code || "configuration error"),
  });
} finally {
  await client.end();
}
