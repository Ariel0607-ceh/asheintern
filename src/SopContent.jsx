import React, { useEffect, useId, useRef, useState } from "react";
import Markdown from "react-markdown";

const markdownElements = ["p", "strong", "em", "ul", "ol", "li", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "code", "pre", "a", "br", "hr"];

export function SopContent({ children, demo = false }) {
  const heading = ({ children: text }) => <h4>{text}</h4>;
  return <div className="sop-content">
    <Markdown skipHtml allowedElements={markdownElements} components={{
      h1: heading, h2: heading, h3: heading, h4: heading, h5: heading, h6: heading,
      a: ({ href, children: text }) => href?.startsWith("https://") && !demo
        ? <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
        : <span>{text}</span>,
    }}>{children || ""}</Markdown>
  </div>;
}

export function SopEditor({ value = "", error }) {
  const id = useId();
  const textarea = useRef(null);
  const [draft, setDraft] = useState(value);
  const [preview, setPreview] = useState(false);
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
    <small id={`${id}-hint`}>Select text to format it. Use Preview to see the result before saving.</small>
    {error && <small id={`${id}-error`}>{error}</small>}
    {preview && <div className="sop-preview" aria-label="Formatted SOP preview"><SopContent demo>{draft}</SopContent></div>}
  </div>;
}
