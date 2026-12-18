import React, { useEffect, useState } from "react";
import { put } from "@vercel/blob/client";
import { ATTACHMENT_LIMITS, MAX_IMAGE_INPUT, MiB, INLINE_MEDIA_TYPES } from "../shared/attachment-limits.js";
import { youtubeEmbedUrl } from "../shared/youtube.js";

async function prepare(file, photosOnly) {
  if (!file) throw Error("Choose a file.");
  if (file.type.startsWith("image/")) {
    if (file.size > MAX_IMAGE_INPUT) throw Error("Choose an image of 10 MiB or less before compression.");
    const image = await createImageBitmap(file);
    const scale = Math.min(1, 1920 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
    image.close();
    for (const quality of [0.84, 0.7, 0.55, 0.4]) {
      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/webp", quality),
      );
      if (!blob || blob.type !== "image/webp")
        throw Error("This browser could not convert the image to WebP.");
      if (blob.size <= 500000 || (quality === 0.4 && blob.size <= ATTACHMENT_LIMITS["image/webp"]))
        return new File([blob], file.name.replace(/\.[^.]*$/, "") + ".webp", {
          type: "image/webp",
        });
    }
    throw Error("This image is still larger than 2 MiB after compression. Choose a smaller image.");
  }
  if (
    photosOnly ||
    !["application/pdf", "video/webm", "video/mp4"].includes(file.type)
  )
    throw Error("Unsupported file type.");
  const limit = ATTACHMENT_LIMITS[file.type];
  if (file.size > limit) throw Error(`Choose a file of ${limit / MiB} MiB or less.${file.type.startsWith("video/") ? " For longer videos, add a YouTube or other HTTPS link." : ""}`);
  return file;
}

function AttachmentPreview({ file, path, demo }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const youtube = youtubeEmbedUrl(file.video_url);
  if (youtube) return <div className="sop-media">
    {playing ? (demo ? <div className="sample-player">Sample YouTube player</div> : (
      <iframe src={youtube} title={file.filename} loading="lazy" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" />
    )) : <button type="button" className="glass youtube-play" onClick={() => setPlaying(true)}>Watch YouTube video</button>}
  </div>;

  if (!INLINE_MEDIA_TYPES.has(file.media_type)) return null;
  const source = demo ? file.preview_url : `/api/${path}/${file.attachment_id}?preview=1`;
  if (!source) return null;
  if (failed) return <small>Preview unavailable. Open the attachment using its link.</small>;
  return <div className="sop-media">
    {file.media_type === "image/webp" ? (
      <img src={source} alt={file.filename} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    ) : (
      <video src={source} controls preload="metadata" playsInline aria-label={file.filename} onError={() => setFailed(true)} />
    )}
  </div>;
}

export function Files({ api, kind, id, editable, demo = false }) {
  const [files, setFiles] = useState([]),
    [message, setMessage] = useState(""),
    [busy, setBusy] = useState(false),
    [progress, setProgress] = useState(0),
    [expanded, setExpanded] = useState(false);
  const path = "files/" + kind + "/" + id;
  useEffect(() => {
    let active = true;
    api(path)
      .then((rows) => {
        if (active) setFiles(rows);
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, api]);
  async function upload(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setProgress(0);
    setMessage("");
    let previewUrl;
    try {
      const file = await prepare(
        form.elements.file.files[0],
        kind === "activities",
      );
      if (demo && kind === "sops" && INLINE_MEDIA_TYPES.has(file.type)) previewUrl = URL.createObjectURL(file);
      const grant = await api(path + "/grant", "POST", {
        filename: file.name,
        type: file.type,
        size: file.size,
        ...(previewUrl ? { preview_url: previewUrl } : {}),
      });
      if (!demo && grant.presignedUrl) {
        const response = await fetch(grant.presignedUrl, {
          method: "PUT",
          headers: {
            "x-vercel-blob-access": "private",
            "x-content-type": file.type,
          },
          body: file,
        });
        if (!response.ok) throw Error("Upload failed. Please try again.");
      } else if (!demo) {
        await put(grant.pathname, file, {
          access: "private",
          token: grant.token,
          contentType: file.type,
          onUploadProgress: (e) => setProgress(Math.round(e.percentage)),
        });
      }
      await api(path + "/" + grant.attachment_id + "/finish", "POST", {});
      setFiles(await api(path));
      form.reset();
    } catch (e) {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <details onToggle={event => setExpanded(event.currentTarget.open)}>
      <summary>Attachments ({files.length})</summary>
      {files.map((f) => (
        <div className="sop-attachment" key={f.attachment_id}>
          <p>
          <a
            href={demo ? "#walkthrough" : f.video_url || "/api/" + path + "/" + f.attachment_id}
            target={demo ? undefined : "_blank"}
            rel="noopener noreferrer"
            onClick={demo ? (event) => {
              event.preventDefault();
              setMessage("Sample attachment. Sign in to open company files.");
            } : undefined}
          >
            {f.filename}
          </a>
          </p>
          {kind === "sops" && expanded && <AttachmentPreview file={f} path={path} demo={demo} />}
        </div>
      ))}
      {editable && (
        <>
          <form onSubmit={upload}>
            <label>
              {kind === "activities"
                ? "Activity photo"
                : "Image, MP4, WebM or PDF"}
              <input
                name="file"
                type="file"
                required
                accept={
                  kind === "activities"
                    ? "image/*"
                    : "image/*,video/mp4,video/webm,application/pdf"
                }
              />
            </label>
            <small className="attachment-hint">Images are compressed to at most 2 MiB (10 MiB original).{kind === "sops" && " PDF: 5 MiB. MP4/WebM: 10 MiB. Use a YouTube or other HTTPS link for longer videos."}</small>
            <button disabled={busy}>
              {busy ? (progress ? "Uploading " + progress + "%" : "Uploading…") : "Upload file"}
            </button>
          </form>
          {kind === "sops" && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const f = e.currentTarget;
                try {
                  await api(path + "/link", "POST", {
                    url: f.elements.url.value,
                    label: f.elements.label.value.trim() || "Reference link",
                  });
                  setFiles(await api(path));
                  f.reset();
                } catch (error) {
                  setMessage(error.message);
                }
              }}
            >
              <label>
                Link title (optional)
                <input type="text" name="label" maxLength={120} placeholder="e.g. Packing tutorial" />
              </label>
              <label>
                Reference or video link
                <input type="url" name="url" required />
              </label>
              <button>Save link</button>
            </form>
          )}
        </>
      )}
      <p role="status">{message}</p>
    </details>
  );
}
