import React, { useState } from "react";
import { INLINE_MEDIA_TYPES } from "../shared/attachment-limits.js";
import { youtubeEmbedUrl } from "../shared/youtube.js";

export function isSopMedia(file) {
  return INLINE_MEDIA_TYPES.has(file.media_type) || Boolean(youtubeEmbedUrl(file.video_url));
}

export function AttachmentPreview({ file, path, demo }) {
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const youtube = youtubeEmbedUrl(file.video_url);
  if (youtube) return <span className="sop-media">
    {playing ? (demo ? <span className="sample-player">Sample YouTube player</span> : (
      <iframe src={youtube} title={file.filename} loading="lazy" allowFullScreen
        referrerPolicy="strict-origin-when-cross-origin"
        allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen" />
    )) : <button type="button" className="glass youtube-play" onClick={() => setPlaying(true)}>Watch YouTube video</button>}
  </span>;

  if (!INLINE_MEDIA_TYPES.has(file.media_type)) return null;
  const source = demo ? file.preview_url : `/api/${path}/${file.attachment_id}?preview=1`;
  if (!source) return null;
  if (failed) return <small>Preview unavailable. Open the attachment using its link.</small>;
  return <span className="sop-media">
    {file.media_type === "image/webp" ? (
      <img src={source} alt={file.filename} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    ) : (
      <video src={source} controls preload="metadata" playsInline aria-label={file.filename} onError={() => setFailed(true)} />
    )}
  </span>;
}

