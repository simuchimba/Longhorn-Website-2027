import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./icon.jsx";

const tools = [
  ["bold", "Bold", (c) => c.toggleBold(), ["bold"]],
  ["italic", "Italic", (c) => c.toggleItalic(), ["italic"]],
  ["heading-2", "Heading", (c) => c.toggleHeading({ level: 2 }), ["heading", { level: 2 }]],
  ["type", "Small heading", (c) => c.toggleHeading({ level: 3 }), ["heading", { level: 3 }]],
  ["list", "Bulleted list", (c) => c.toggleBulletList(), ["bulletList"]],
  ["list-ordered", "Numbered list", (c) => c.toggleOrderedList(), ["orderedList"]],
  ["quote", "Quote", (c) => c.toggleBlockquote(), ["blockquote"]],
];

function tidyLink(value) {
  const link = value.trim();
  if (!link || /^(https?:\/\/|mailto:|tel:|\/(?!\/))/i.test(link)) return link;
  if (/^[^\s@/]+@[^\s@/]+\.\w+$/.test(link)) return `mailto:${link}`;
  return /^[\w-]+(\.[\w-]+)+/.test(link) ? `https://${link}` : `/${link.replace(/^[/\\]+|:.*$/g, "")}`;
}

export function Rich({ value, label, onChange }) {
  const host = useRef();
  const editor = useRef();
  const change = useRef(onChange);
  change.current = onChange;
  const [, redraw] = useState(0);
  const [link, setLink] = useState(null);

  useEffect(() => {
    editor.current = new Editor({
      element: host.current,
      content: value,
      injectCSS: false,
      extensions: [StarterKit.configure({
        heading: { levels: [2, 3] }, code: false, codeBlock: false, horizontalRule: false,
        strike: false, underline: false, link: { openOnClick: false },
      })],
      editorProps: { attributes: { role: "textbox", "aria-multiline": "true", "aria-label": label } },
      onUpdate: ({ editor }) => change.current(editor.isEmpty ? "" : editor.getHTML()),
      onTransaction: () => redraw((n) => n + 1),
    });
    redraw((n) => n + 1);
    return () => editor.current.destroy();
  }, []);

  const e = editor.current;
  function applyLink() {
    const chain = e.chain().focus().extendMarkRange("link");
    const href = tidyLink(link);
    (href ? chain.setLink({ href }) : chain.unsetLink()).run();
    setLink(null);
  }
  return (
    <div class="rich">
      <div class="rich-bar" role="toolbar" aria-label={`${label} formatting`} onMouseDown={(ev) => ev.preventDefault() /* Keeps the cursor in the text. */}>
        {tools.map(([icon, name, run, active]) => (
          <button key={name} type="button" title={name} aria-label={name} aria-pressed={e?.isActive(...active) ?? false} onClick={() => run(e.chain().focus()).run()}><Icon name={icon} size={18} /></button>
        ))}
        <button type="button" title="Link" aria-label="Link" aria-pressed={e?.isActive("link") ?? false} onClick={() => setLink(link === null ? (e.getAttributes("link").href ?? "") : null)}><Icon name="link" size={18} /></button>
        <button type="button" title="Undo" aria-label="Undo" onClick={() => e.chain().focus().undo().run()}><Icon name="undo-2" size={18} /></button>
        <button type="button" title="Redo" aria-label="Redo" onClick={() => e.chain().focus().redo().run()}><Icon name="redo-2" size={18} /></button>
      </div>
      {link !== null && (
        <div class="rich-link">
          <input value={link} aria-label="Link address" placeholder="/contact or https://" ref={(el) => el && link === (e.getAttributes("link").href ?? "") && el.focus()}
            onInput={(ev) => setLink(ev.target.value)} onKeyDown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); applyLink(); } }} />
          <button type="button" class="button" onClick={applyLink}>{link ? "Save" : "Remove"}</button>
        </div>
      )}
      <div ref={host} />
    </div>
  );
}
