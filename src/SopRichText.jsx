import React, { useEffect } from "react";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Markdown } from "@tiptap/markdown";

const extensions = [
  StarterKit.configure({
    link: { openOnClick: false },
    strike: false,
    underline: false,
  }),
  Markdown.configure({ markedOptions: { gfm: false } }),
];

export function SopRichText({ value, onChange, label, kind, disabled }) {
  const placeholder = kind === "step" ? "Describe what the reader needs to do…" : "Write the introduction or additional notes…";
  const editor = useEditor({
    extensions,
    content: value,
    contentType: "markdown",
    editable: !disabled,
    editorProps: {
      attributes: {
        class: "sop-rich-text",
        role: "textbox",
        "aria-label": "Instructions",
        "aria-multiline": "true",
        "aria-placeholder": placeholder,
        "data-placeholder": placeholder,
      },
    },
    onUpdate: ({ editor }) => onChange(editor.isEmpty ? "" : editor.getMarkdown()),
  });

  useEffect(() => { editor?.setEditable(!disabled, false); }, [editor, disabled]);

  const active = useEditorState({ editor, selector: ({ editor }) => ({
    bold: editor?.isActive("bold"),
    italic: editor?.isActive("italic"),
    bulletList: editor?.isActive("bulletList"),
    orderedList: editor?.isActive("orderedList"),
    heading: editor?.isActive("heading", { level: 2 }),
    undo: editor?.can().undo(),
    redo: editor?.can().redo(),
  }) });
  const command = fn => { if (editor && !disabled) fn(editor.chain().focus()).run(); };
  const keepSelection = event => event.preventDefault();

  return <div className="sop-instructions">
    <span className="sop-instruction-label">Instructions</span>
    <div className="sop-writing-surface">
      <div className="sop-formatting" aria-label={`${label} formatting`} role="group">
        <button className="glass" type="button" aria-pressed={!!active?.bold} onMouseDown={keepSelection} onClick={() => command(chain => chain.toggleBold())}><strong>Bold</strong></button>
        <button className="glass" type="button" aria-pressed={!!active?.italic} onMouseDown={keepSelection} onClick={() => command(chain => chain.toggleItalic())}><em>Italic</em></button>
        <button className="glass" type="button" aria-pressed={!!active?.bulletList} onMouseDown={keepSelection} onClick={() => command(chain => chain.toggleBulletList())}>• Bullets</button>
        <button className="glass" type="button" aria-pressed={!!active?.orderedList} onMouseDown={keepSelection} onClick={() => command(chain => chain.toggleOrderedList())}>1. Numbered</button>
        {kind === "text" && <button className="glass" type="button" aria-pressed={!!active?.heading} onMouseDown={keepSelection} onClick={() => command(chain => chain.toggleHeading({ level: 2 }))}>Heading</button>}
        <button className="glass sop-history-action" type="button" aria-label="Undo" title="Undo" disabled={!active?.undo} onMouseDown={keepSelection} onClick={() => command(chain => chain.undo())}>↶</button>
        <button className="glass sop-history-action" type="button" aria-label="Redo" title="Redo" disabled={!active?.redo} onMouseDown={keepSelection} onClick={() => command(chain => chain.redo())}>↷</button>
      </div>
      <EditorContent editor={editor} />
    </div>
  </div>;
}
