import express from "express";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { head, get, del, issueSignedToken, presignUrl } from "@vercel/blob";
import { generateClientTokenFromReadWriteToken } from "@vercel/blob/client";
import { z } from "zod";
import { recordAccess } from "./access.js";
import { ATTACHMENT_LIMITS, MAX_IMAGE_INPUT, INLINE_MEDIA_TYPES } from "../shared/attachment-limits.js";

const max = ATTACHMENT_LIMITS;
const reject = (status) => {
  throw Object.assign(new Error(), { status });
};

function byteRange(value, size) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value);
  if (!match || (!match[1] && !match[2]) || !Number.isSafeInteger(size) || size < 1) return null;
  const suffix = !match[1];
  const start = suffix ? Math.max(0, size - Number(match[2])) : Number(match[1]);
  const end = suffix || !match[2] ? size - 1 : Math.min(Number(match[2]), size - 1);
  if ((suffix && Number(match[2]) < 1) || !Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= size || end < start) return null;
  return { start, end };
}
export async function readActivityPhoto(pathname) {
  const blob = await get(pathname, {
    access: "private",
    abortSignal: AbortSignal.timeout(8000),
  });
  if (!blob?.stream) throw new Error("Activity photo is unavailable.");
  if (blob.blob.contentType !== "image/webp" || blob.blob.size > MAX_IMAGE_INPUT) {
    await blob.stream.cancel();
    throw new Error("Activity photo is not a supported image.");
  }
  return Buffer.from(await new Response(blob.stream).arrayBuffer());
}

export async function drainDeletes(db, remove = del) {
  await db.query("DELETE FROM sop WHERE NOT published AND updated_at < now()-interval '1 day'");
  await db.query(
    "DELETE FROM attachments WHERE pathname IS NOT NULL AND NOT ready AND reserved_at < now()-interval '1 hour'",
  );
  const batch = await db.query(
    "SELECT pathname FROM blob_deletions WHERE retry_after<=now() ORDER BY retry_after LIMIT 100",
  );
  for (const { pathname } of batch.rows) {
    try {
      await remove(pathname);
    } catch {
      await db.query(
        "UPDATE blob_deletions SET retry_after=now()+interval '1 hour' WHERE pathname=$1",
        [pathname],
      );
      continue;
    }
    await db.query("DELETE FROM blob_deletions WHERE pathname=$1", [pathname]);
  }
}
export function blobRoutes(db, { loadAttachment = get } = {}) {
  const router = express.Router();
  router.use("/:kind/:id", async (req, res, next) => {
    const id = z.coerce.number().positive().int().parse(req.params.id);
    if (req.params.kind === "sops") {
      if (!["GET", "HEAD"].includes(req.method) && req.user.role !== "sv_internship")
        reject(403);
      if (
        !(await db.query("SELECT 1 FROM sop WHERE sop_id=$1 AND (published OR (created_by=$2 AND $3='sv_internship'))", [id, req.user.user_id, req.user.role])).rows.length
      )
        reject(404);
      req.parent = "sop_id";
    } else if (req.params.kind === "activities") {
      const student = (
        await db.query(
          "SELECT s.* FROM students s JOIN daily_activities a USING(student_id) JOIN users u ON u.user_id=s.user_id WHERE a.activity_id=$1 AND u.qa_account=$2",
          [id, req.user.qa_account],
        )
      ).rows[0];
      const access = recordAccess(req.user, student);
      if (access === "none" || (req.method !== "GET" && access !== "edit"))
        reject(403);
      req.parent = "activity_id";
    } else reject(404);
    req.parentId = id;
    next();
  });
  const route = "/:kind/:id";
  router.get(route, async (req, res) =>
    res.json(
      (
        await db.query(
          `SELECT attachment_id,filename,video_url,media_type FROM attachments WHERE ${req.parent}=$1 AND ready`,
          [req.parentId],
        )
      ).rows,
    ),
  );
  router.post(route + "/link", async (req, res) => {
    const { url, label } = z.object({
      url: z.url({ protocol: /^https$/ }).max(2048),
      label: z.string().trim().min(1).max(120).default("Video link"),
    }).strict().parse(req.body);
    if (req.parent !== "sop_id") reject(400);
    const result = await db.query(
      "INSERT INTO attachments(sop_id,uploaded_by,video_url,filename,media_type,ready) VALUES($1,$2,$3,$4,'text/uri-list',true) RETURNING attachment_id",
      [req.parentId, req.user.user_id, url, label],
    );
    res.status(201).json(result.rows[0]);
  });
  router.post(route + "/grant", async (req, res) => {
    const v = z
      .object({
        filename: z.string().min(1).max(250),
        type: z.enum(Object.keys(max)),
        size: z.number().int().positive(),
      })
      .parse(req.body);
    if (
      v.size > max[v.type] ||
      (req.parent === "activity_id" && v.type !== "image/webp")
    )
      reject(400);
    const pathname = "attachments/" + randomUUID();
    const constraints = {
      pathname,
      allowedContentTypes: [v.type],
      maximumSizeInBytes: v.size,
      validUntil: Date.now() + 300000,
    };
    const uploadOptions = {
      allowOverwrite: false,
      addRandomSuffix: false,
    };
    const grant = process.env.BLOB_STORE_ID
      ? await presignUrl(
          await issueSignedToken({ ...constraints, operations: ["put"] }),
          { ...constraints, ...uploadOptions, operation: "put", access: "private" },
        )
      : { token: await generateClientTokenFromReadWriteToken({ ...constraints, ...uploadOptions }) };
    const row = (
      await db.query(
        `INSERT INTO attachments(${req.parent},uploaded_by,pathname,filename,media_type,size_bytes) VALUES($1,$2,$3,$4,$5,$6) RETURNING attachment_id`,
        [req.parentId, req.user.user_id, pathname, v.filename, v.type, v.size],
      )
    ).rows[0];
    res.json({ ...row, pathname, ...grant });
  });
  router.post(route + "/:file/finish", async (req, res) => {
    const row = (
      await db.query(
        `SELECT * FROM attachments WHERE attachment_id=$1 AND ${req.parent}=$2 AND uploaded_by=$3`,
        [req.params.file, req.parentId, req.user.user_id],
      )
    ).rows[0];
    if (!row) reject(404);
    const info = await head(row.pathname);
    if (
      info.size !== Number(row.size_bytes) ||
      info.contentType !== row.media_type
    )
      reject(400);
    const sample = await get(row.pathname, {
      access: "private",
      headers: { Range: "bytes=0-15" },
    });
    if (!sample?.stream) reject(400);
    const reader = sample.stream.getReader();
    let prefix = Buffer.alloc(0);
    try {
      while (prefix.length < 16) {
        const chunk = await reader.read();
        if (chunk.done) break;
        prefix = Buffer.concat([
          prefix,
          Buffer.from(chunk.value).subarray(0, 16 - prefix.length),
        ]);
      }
    } finally {
      await reader.cancel();
    }
    const magic = prefix.toString("latin1");
    const matches = {
      "image/webp": magic.startsWith("RIFF") && magic.slice(8, 12) === "WEBP",
      "video/mp4": magic.slice(4, 8) === "ftyp",
      "video/webm": prefix.subarray(0, 4).toString("hex") === "1a45dfa3",
      "application/pdf": magic.startsWith("%PDF-"),
    };
    if (!matches[row.media_type]) reject(400);
    await db.query(
      "UPDATE attachments SET ready=true,blob_url=$2 WHERE attachment_id=$1",
      [row.attachment_id, info.url],
    );
    res.sendStatus(204);
  });
  router.get(route + "/:file", async (req, res) => {
    const row = (
      await db.query(
        `SELECT * FROM attachments WHERE attachment_id=$1 AND ${req.parent}=$2 AND ready`,
        [req.params.file, req.parentId],
      )
    ).rows[0];
    if (!row?.pathname) reject(404);
    const inline = req.query.preview === "1" && req.parent === "sop_id" && INLINE_MEDIA_TYPES.has(row.media_type);
    const video = inline && row.media_type.startsWith("video/");
    let size = Number(row.size_bytes);
    if (video && (!Number.isSafeInteger(size) || size < 1)) size = (await head(row.pathname)).size;
    let range;
    if (video) {
      res.set("Accept-Ranges", "bytes");
      if (req.method === "GET" && req.headers.range) {
        range = byteRange(req.headers.range, size);
        if (!range) return res.set("Content-Range", `bytes */${size}`).sendStatus(416);
      }
    }

    if (req.method === "HEAD" && inline && Number.isSafeInteger(size) && size > 0) {
      res.set("Content-Disposition", "inline").type(row.media_type).set("Content-Length", String(size));
      return res.end();
    }
    const blob = await loadAttachment(row.pathname, {
      access: "private",
      ...(range ? { headers: { Range: `bytes=${range.start}-${range.end}` } } : {}),
    });
    if (!blob?.stream) reject(404);
    if (inline) res.set("Content-Disposition", "inline");
    else res.attachment(row.filename);
    res.type(row.media_type);
    const contentRange = blob.headers.get("content-range");
    if (range && contentRange) {
      res.status(206).set("Content-Range", contentRange);
    } else if (range) {
      // A provider returning the entire object must be served as a full 200 response.
      res.removeHeader("Accept-Ranges");
    }
    const contentLength = blob.headers.get("content-length");
    if (inline && contentLength) res.set("Content-Length", contentLength);
    await pipeline(Readable.fromWeb(blob.stream), res);
  });
  return router;
}
