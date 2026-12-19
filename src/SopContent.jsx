import React, { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import Markdown from "react-markdown";
import { AttachmentPreview, isSopMedia } from "./SopMedia.jsx";

const markdownElements = ["p", "strong", "em", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre", "a", "br", "hr"];
const MediaContext = createContext(null);
const heading = ({ children: text }) => <h4>{text}</h4>;

function SopLink({ href, children: text }) {
  const { files, path, demo } = useContext(MediaContext);
  const mediaId = href?.match(/^#sop-media-(\d+)$/)?.[1];
  if (mediaId) {
    const file = files.find(item => String(item.attachment_id) === mediaId && isSopMedia(item));
    return file ? <span className="sop-inline-media">
      <AttachmentPreview key={file.attachment_id} file={file} path={path} demo={demo} />
      {demo ? <small>{file.filename}</small> : <a href={file.video_url || `/api/${path}/${file.attachment_id}`} target="_blank" rel="noopener noreferrer">{file.filename}</a>}
    </span> : <small>Media unavailable</small>;
  }
  return href?.startsWith("https://") && !demo
    ? <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
    : <span>{text}</span>;
}

const markdownComponents = {
  h1: heading, h2: heading, h3: heading, h4: heading, h5: heading, h6: heading, a: SopLink,
};

export function SopContent({ children, demo = false, files = [], path }) {
  return <MediaContext.Provider value={{ files, path, demo }}>
    <div className="sop-content">
      <Markdown skipHtml allowedElements={markdownElements} components={markdownComponents}>{children || ""}</Markdown>
    </div>
  </MediaContext.Provider>;
}

export function SopEditor({ value = "", error, api, sopId, demo = false }) {
  const id = useId();
  const textarea = useRef(null);
  const [draft, setDraft] = useState(value);
  const [preview, setPreview] = useState(false);
  const [media, setMedia] = useState([]);
  const [selected, setSelected] = useState("");
  const [mediaError, setMediaError] = useState("");
  const path = sopId ? `files/sops/${sopId}` : undefined;
  useEffect(() => {
    if (!path || !api) return;
    let active = true;
    api(path).then(rows => {
      if (active) setMedia(rows.filter(isSopMedia));
    }).catch(error => { if (active) setMediaError(error.message); });
    return () => { active = false; };
  }, [api, path]);
  useEffect(() => {
    const form = textarea.current.form;
    const reset = () => { setDraft(value); setPreview(false); };
    form.addEventListener("reset", reset);
    return () => form.removeEventListener("reset", reset);
  }, [value]);

  function wrap(marker, placeholder) {
    const input = textarea.current;
    const { selectionStart: start, selectionEnd: end } = input;
    const selection = input.value.slice(start, end) || placeholder;
    input.setRangeText(marker + selection + marker, start, end, "select");
    input.focus();
    input.setSelectionRange(start + marker.length, start + marker.length + selection.length);
    setDraft(input.value);
  }

  function formatLines(prefix, placeholder) {
    const input = textarea.current;
    const start = input.selectionStart === 0 ? 0 : input.value.lastIndexOf("\n", input.selectionStart - 1) + 1;
    const nextBreak = input.value.indexOf("\n", input.selectionEnd);
    const end = nextBreak === -1 ? input.value.length : nextBreak;
    const replacement = (input.value.slice(start, end) || placeholder).split("\n")
      .map((line, index) => prefix(index) + line).join("\n");
    input.setRangeText(replacement, start, end, "select");
    input.focus();
    setDraft(input.value);
  }

  function insertMedia() {
    const file = media.find(item => String(item.attachment_id) === selected);
    if (!file) return;
    const input = textarea.current;
    const cursor = input.selectionEnd;
    const start = cursor === 0 ? 0 : input.value.lastIndexOf("\n", cursor - 1) + 1;
    const nextBreak = input.value.indexOf("\n", cursor);
    const end = nextBreak === -1 ? input.value.length : nextBreak;
    const line = input.value.slice(start, end);
    const listPrefix = line.match(/^\s*(?:\d+[.)]|[-+*])\s+/)?.[0];
    const indent = listPrefix ? " ".repeat(listPrefix.length) : "";
    const label = file.filename.replace(/[\[\]\\\r\n]/g, " ");
    const marker = `[Media: ${label}](#sop-media-${file.attachment_id})`;
    const insertion = `\n\n${indent}${marker}\n`;
    if (input.value.length + insertion.length > input.maxLength) {
      setMediaError("The SOP content is full. Shorten the text before inserting media.");
      return;
    }
    setMediaError("");
    input.setRangeText(insertion, end, end, "end");
    input.focus();
    setDraft(input.value);
  }

  return <div className="sop-editor">
    <label htmlFor={id}>Content</label>
    <div className="sop-formatting" role="group" aria-label="SOP content formatting">
      <button className="glass" type="button" onClick={() => wrap("**", "Bold text")}><strong>Bold</strong></button>
      <button className="glass" type="button" onClick={() => wrap("*", "Italic text")}><em>Italic</em></button>
      <button className="glass" type="button" onClick={() => formatLines(() => "- ", "List item")}>Bullets</button>
      <button className="glass" type="button" onClick={() => formatLines(index => `${index + 1}. `, "Step")}>Numbered</button>
      <button className="glass" type="button" onClick={() => formatLines(() => "## ", "Heading")}>Heading</button>
      <button className="glass" type="button" aria-pressed={preview} onClick={() => setPreview(!preview)}>Preview</button>
    </div>
    <textarea ref={textarea} id={id} name="content" defaultValue={value} required maxLength={16000}
      aria-invalid={error ? true : undefined} aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
      onInput={event => setDraft(event.currentTarget.value)} />
    {path && <div className="sop-media-insert">
      <label>Step media
        <select value={selected} onChange={event => setSelected(event.target.value)}>
          <option value="">Choose an uploaded image or video</option>
          {media.map(file => <option key={file.attachment_id} value={file.attachment_id}>{file.filename}</option>)}
        </select>
      </label>
      <button className="glass" type="button" disabled={!selected} onClick={insertMedia}>Insert media below step</button>
      <small>Place the cursor on a step, choose a saved image, video or YouTube link, then insert it below the step. Upload media in Attachments first.</small>
      {mediaError && <small role="status">{mediaError}</small>}
    </div>}
    <small id={`${id}-hint`}>Select text to format it. Use Preview to see the result before saving.</small>
    {error && <small id={`${id}-error`}>{error}</small>}
    {preview && <div className="sop-preview" aria-label="Formatted SOP preview"><SopContent files={media} path={path} demo={demo}>{draft}</SopContent></div>}
  </div>;
}
