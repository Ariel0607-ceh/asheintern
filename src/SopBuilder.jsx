import React, { useEffect, useRef, useState } from "react";
import { prepareAttachment, uploadAttachment } from "./Files.jsx";
import { AttachmentPreview } from "./SopMedia.jsx";
import { SopContent } from "./SopContent.jsx";
import { readSopBlocks, writeSopBlocks } from "../shared/sop-builder.js";
import { SopRichText } from "./SopRichText.jsx";
import { closestCenter, DndContext, KeyboardSensor, PointerSensor, useSensor, useSensors } from "@dnd-kit/core";
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

const initialStep = () => ({ kind: "step", text: "", media: [] });

function StepCard({ block, label, first, last, files, path, demo, update, move, remove, addFile, addLink, disabled }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: block.key, disabled });
  const [showLink, setShowLink] = useState(false);
  const [url, setUrl] = useState("");
  const [linkTitle, setLinkTitle] = useState("");
  const [error, setError] = useState("");
  const [preparing, setPreparing] = useState(false);

  async function selectFiles(event) {
    const input = event.currentTarget;
    const selected = Array.from(input.files);
    input.value = "";
    if (!selected.length) return;
    setPreparing(true);
    setError("");
    try {
      await addFile(selected);
    } catch (error) { setError(error.message); }
    finally { setPreparing(false); }
  }

  function insertLink() {
    try {
      const parsed = new URL(url.trim());
      if (parsed.protocol !== "https:" || parsed.href.length > 2048) throw Error();
      addLink(parsed.href, linkTitle.trim() || (parsed.hostname.includes("youtu") ? "YouTube video" : parsed.hostname));
      setUrl(""); setLinkTitle(""); setShowLink(false); setError("");
    } catch { setError("Enter a valid HTTPS link."); }
  }

  return <section ref={setNodeRef} className={`sop-step-card${isDragging ? " sop-step-dragging" : ""}`} aria-label={label}
    style={{ transform: CSS.Translate.toString(transform), transition: matchMedia("(prefers-reduced-motion: reduce)").matches ? "none" : transition }}>
    <div className="sop-step-head">
      <div className="sop-step-title">
        <button type="button" className="glass sop-drag-handle" ref={setActivatorNodeRef} {...attributes} {...listeners}
          aria-label={`Drag to reorder ${label.toLowerCase()}`} title="Drag to reorder" disabled={disabled}>
          <span aria-hidden="true">⠿</span>
        </button>
        <h4>{label}</h4>
      </div>
      <div className="sop-step-actions">
        <button type="button" className="glass" aria-label={`Move ${label.toLowerCase()} up`} disabled={first} onClick={() => move(-1)}>↑</button>
        <button type="button" className="glass" aria-label={`Move ${label.toLowerCase()} down`} disabled={last} onClick={() => move(1)}>↓</button>
        <button type="button" className="glass sop-remove" onClick={remove}>Remove</button>
      </div>
    </div>
    <SopRichText value={block.text} onChange={text => update(current => ({ ...current, text }))} label={label} kind={block.kind} disabled={disabled} />
    {block.media.length > 0 && <div className="sop-step-media-list">
      {block.media.map((id, index) => {
        const file = files.find(item => String(item.attachment_id) === id);
        return <div className="sop-step-media" key={`${id}-${index}`}>
          <div className="sop-media-caption"><strong>{file?.filename || "Unavailable attachment"}</strong>
            <button type="button" className="glass sop-remove" aria-label={`Remove ${file?.filename || "attachment"} from step`} onClick={() => update(current => ({ ...current, media: current.media.filter((_, i) => i !== index) }))}>Remove from step</button>
          </div>
          {file && <AttachmentPreview file={file} path={path} demo={demo} />}
        </div>;
      })}
    </div>}
    <div className="sop-add-media">
      <label className="sop-upload-control glass">
        {preparing ? "Preparing file…" : "+ Image, video or PDF"}
        <input type="file" aria-label={`Add file to ${label.toLowerCase()}`} accept="image/*,video/mp4,video/webm,application/pdf" multiple disabled={preparing} onChange={selectFiles} />
      </label>
      <button type="button" className="glass" aria-expanded={showLink} onClick={() => setShowLink(!showLink)}>+ YouTube or link</button>
      {files.some(file => !block.media.includes(String(file.attachment_id))) && <label className="sop-existing-media">
        <span>Use existing attachment</span>
        <select value="" onChange={event => { const id = event.target.value; if (id) update(current => ({ ...current, media: [...current.media, id] })); }}>
          <option value="">Choose a file or link</option>
          {files.filter(file => !block.media.includes(String(file.attachment_id))).map(file => <option value={file.attachment_id} key={file.attachment_id}>{file.filename}</option>)}
        </select>
      </label>}
    </div>
    {showLink && <div className="sop-link-entry">
      <label>URL<input type="url" value={url} onChange={event => setUrl(event.target.value)} placeholder="https://www.youtube.com/watch?v=…" /></label>
      <label>Link title (optional)<input maxLength={120} value={linkTitle} onChange={event => setLinkTitle(event.target.value)} placeholder="Packing tutorial" /></label>
      <button type="button" className="glass" onClick={insertLink}>Add link to step</button>
    </div>}
    {error && <p role="alert" className="sop-editor-error">{error}</p>}
  </section>;
}

export function SopBuilder({ record, api, demo, hidden = false, onDirtyChange, onCancel, onSaved }) {
  const id = record.sop_id;
  const path = id ? `files/sops/${id}` : undefined;
  const nextKey = useRef(0);
  const allocate = () => String(++nextKey.current);
  const [blocks, setBlocks] = useState(() => readSopBlocks(record.content).map(block => ({ ...block, key: allocate() })));
  const original = useRef(JSON.stringify(blocks));
  const [files, setFiles] = useState([]);
  const [pending, setPending] = useState([]);
  const [title, setTitle] = useState(record.title || "");
  const [category, setCategory] = useState(record.category || "");
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preparing, setPreparing] = useState(0);
  const [progress, setProgress] = useState("");
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 7 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const localUrls = useRef(new Set());
  const uploaded = useRef(new Map());
  const createdId = useRef(null);
  const mounted = useRef(true);
  const dirty = title !== (record.title || "") || category !== (record.category || "") || JSON.stringify(blocks) !== original.current;

  useEffect(() => { onDirtyChange?.(dirty || busy || preparing > 0); }, [dirty, busy, preparing, onDirtyChange]);

  useEffect(() => {
    mounted.current = true;
    if (path) api(path).then(rows => { if (mounted.current) setFiles(rows); }).catch(error => { if (mounted.current) setError(error.message); });
    return () => { mounted.current = false; for (const url of localUrls.current) URL.revokeObjectURL(url); };
  }, [api, path]);
  const allFiles = [...files, ...pending];
  const lookup = id => allFiles.find(file => String(file.attachment_id) === id) || { attachment_id: id, filename: "Attachment" };
  const changeBlock = (key, change) => setBlocks(current => current.map(block => block.key === key ? change(block) : block));
  const addBlock = kind => setBlocks(current => [...current, { ...initialStep(), kind, key: allocate() }]);
  function moveBlock(index, direction) {
    setBlocks(current => arrayMove(current, index, index + direction));
  }
  function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    setBlocks(current => {
      const from = current.findIndex(block => block.key === active.id);
      const to = current.findIndex(block => block.key === over.id);
      return from < 0 || to < 0 ? current : arrayMove(current, from, to);
    });
  }
  function addPending(key, items) {
    const staged = items.map(item => ({ ...item, attachment_id: String(900000000000 + Number(allocate())) }));
    setPending(current => [...current, ...staged]);
    changeBlock(key, block => ({ ...block, media: [...block.media, ...staged.map(file => file.attachment_id)] }));
  }
  async function addFiles(key, selected) {
    setPreparing(count => count + 1);
    try {
      const ready = [];
      for (const file of selected) ready.push(await prepareAttachment(file));
      if (!mounted.current) return;
      addPending(key, ready.map(file => {
        const preview_url = URL.createObjectURL(file);
        localUrls.current.add(preview_url);
        return { file, filename: file.name, media_type: file.type, preview_url };
      }));
    } finally { if (mounted.current) setPreparing(count => count - 1); }
  }
  function contentWith(resolve) {
    return record.content && JSON.stringify(blocks) === original.current ? record.content : writeSopBlocks(blocks, resolve);
  }

  async function save(event) {
    event.preventDefault();
    if (busy || preparing) return;
    setError("");
    const content = contentWith(lookup);
    if (!blocks.some(block => block.text.trim()) || content.length > 16000) { setError("Enter instructions for the SOP (maximum 16,000 characters)."); return; }
    if (!title.trim() || !category.trim()) { setError("Enter a title and category."); return; }
    const used = new Set(blocks.flatMap(block => block.media));
    const uploads = pending.filter(file => used.has(file.attachment_id));
    const values = { title: title.trim(), category: category.trim() };
    setBusy(true);
    const retrying = Boolean(createdId.current);
    let sopId = id || createdId.current;
    try {
      if (!sopId) {
        setProgress("Saving procedure…");
        const newRecord = await api("sops", "POST", { ...values, draft: uploads.length > 0, content: contentWith(mediaId => pending.some(file => file.attachment_id === mediaId) ? null : lookup(mediaId)) || "Procedure" });
        sopId = newRecord.sop_id;
        createdId.current = sopId;
      }
      const uploadPath = `files/sops/${sopId}`;
      for (const [index, item] of uploads.entries()) {
        if (uploaded.current.has(item.attachment_id)) continue;
        setProgress(`Saving attachment ${index + 1} of ${uploads.length}…`);
        const attachmentId = item.file
          ? await uploadAttachment(api, uploadPath, item.file, demo, percent => setProgress(`Uploading ${item.filename} · ${percent}%`))
          : (await api(uploadPath + "/link", "POST", { url: item.video_url, label: item.filename })).attachment_id;
        uploaded.current.set(item.attachment_id, attachmentId);
      }
      const finalContent = contentWith(mediaId => {
        const file = lookup(mediaId);
        return file && { ...file, attachment_id: uploaded.current.get(mediaId) || file.attachment_id };
      });
      if (id || uploads.length || retrying) await api(`sops/${sopId}`, "PUT", { ...values, content: finalContent });
      onSaved(values.title);
    } catch (error) {
      if (!id && createdId.current) {
        try { await api(`sops/${createdId.current}`, "DELETE", {}); createdId.current = null; uploaded.current.clear(); }
        catch { setError(`${error.message} The new procedure could not be cleaned up. Retry Save SOP to finish it.`); return; }
      }
      setError(error.message || "Could not save the SOP. Your edits are still here.");
    } finally { setBusy(false); setProgress(""); }
  }

  const previewContent = contentWith(lookup);
  let stepNumber = 0;
  return <div className="paper sop-builder" hidden={hidden}>
    <form onSubmit={save}>
      <div className="sop-builder-head">
        <div><h3>{id ? "Edit SOP" : "Create an SOP"}</h3><p>Write each instruction and add its supporting media in the same step.</p>
          {dirty && <span className="sop-draft-status" role="status">Unsaved draft · kept in this workspace</span>}</div>
        <button type="button" className="glass" disabled={busy || preparing > 0 || !!createdId.current} onClick={onCancel}>Back to SOP library</button>
      </div>
      <fieldset disabled={busy} className="sop-builder-fields">
        <div className="sop-meta-fields">
          <label>Title<input name="title" required value={title} onChange={event => setTitle(event.target.value)} placeholder="e.g. Receiving and checking stock" /></label>
          <label>Category<input name="category" required value={category} onChange={event => setCategory(event.target.value)} placeholder="e.g. Warehouse" /></label>
        </div>
        <div className="sop-builder-section"><h4>Procedure</h4><small>Drag the handle to reorder a step. Images: 2 MiB after compression · Videos: 10 MiB · PDF: 5 MiB. Longer videos can use a YouTube link.</small></div>
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={blocks.map(block => block.key)} strategy={verticalListSortingStrategy}>
        {blocks.map((block, index) => <StepCard key={block.key} block={block} label={block.kind === "step" ? `Step ${++stepNumber}` : "Text section"}
          first={index === 0} last={index === blocks.length - 1} files={allFiles} path={path} demo={demo}
          update={change => changeBlock(block.key, change)} move={direction => moveBlock(index, direction)} disabled={busy}
          remove={() => setBlocks(current => current.filter(item => item.key !== block.key))}
          addFile={selected => addFiles(block.key, selected)}
          addLink={(url, filename) => addPending(block.key, [{ video_url: url, filename, media_type: "text/uri-list" }])} />)}
        </SortableContext>
        </DndContext>
        <div className="sop-builder-add">
          <button type="button" className="glass" onClick={() => addBlock("step")}>+ Add step</button>
          <button type="button" className="glass" onClick={() => addBlock("text")}>+ Add text section</button>
        </div>
      </fieldset>
      {preview && <section className="sop-preview" aria-label="Formatted SOP preview"><h4>{title || "SOP preview"}</h4><p className="sop-category">{category}</p><SopContent files={allFiles} path={path} demo={demo}>{previewContent}</SopContent></section>}
      {error && <p className="sop-editor-error" role="alert">{error}</p>}
      <div className="sop-builder-footer">
        <p role="status">{progress || (preparing ? "Preparing media…" : dirty ? "Draft retained across workspace tabs. Save SOP to publish your changes." : "Media and instructions are saved together.")}</p>
        <button type="button" className="glass" aria-pressed={preview} disabled={busy} onClick={() => setPreview(!preview)}>{preview ? "Hide preview" : "Preview SOP"}</button>
        <button type="submit" className="button glass" disabled={busy || preparing > 0}>{busy ? "Saving…" : "Save SOP"}</button>
      </div>
    </form>
  </div>;
}
