import { useCallback, useEffect, useMemo, useRef, useState } from "preact/hooks";
import { Icon } from "./icon.jsx";
import { api } from "./lib.js";
import { pickPicture } from "./picker.jsx";
import { Rich } from "./rich.jsx";

const id = () => Math.random().toString(36).slice(2, 12).padEnd(10, "0");
const blank = (field, icons) =>
  ({ items: [], lines: [], toggle: false, image: null, icon: icons[0], select: field.options?.[0][0] })[field.type] ?? "";
const empty = (fields, icons) => Object.fromEntries(fields.map((f) => [f.name, blank(f, icons)]));
const plain = (text) => text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();

/** A short reminder of what a section says, shown while it is closed. */
function summary(block, spec) {
  for (const name of ["heading", "quote", "body", "text", "caption"]) if (block[name]) return plain(block[name]).slice(0, 80);
  const first = block.items?.[0];
  return first ? plain(first.title || first.strong || first.label || first.caption || "") || spec.about : spec.about;
}

function Dialog({ title, className = "", onClose, children }) {
  const ref = useRef();
  useEffect(() => ref.current.showModal(), []);
  return (
    <dialog ref={ref} class={className} aria-label={title} onClose={onClose} onClick={(e) => e.target === ref.current && onClose()}>
      {className && <div class="picker-head"><h2>{title}</h2><button type="button" class="icon-button" aria-label="Close" onClick={onClose}><Icon name="x" size={22} /></button></div>}
      <div>{!className && <h2>{title}</h2>}{children}</div>
    </dialog>
  );
}

function Picture({ value, onChange, pictures, label }) {
  const picture = pictures.current[value];
  async function choose() {
    const item = await pickPicture();
    if (!item) return;
    pictures.current[item.id] = item;
    onChange(item.id);
  }
  return (
    <div class="image-field">
      <div class="image-preview">{picture ? <img src={picture.url} alt={picture.alt} /> : <span>No picture chosen</span>}</div>
      <button type="button" class="button quiet" aria-label={`Choose: ${label}`} onClick={choose}><Icon name="image" size={17} />Choose picture</button>
      {value && <button type="button" class="button quiet" onClick={() => onChange(null)}>Remove</button>}
    </div>
  );
}

function Items({ field, value, onChange, ctx }) {
  const list = value ?? [];
  const [open, setOpen] = useState(null);
  const set = (i, item) => onChange(list.map((x, n) => (n === i ? item : x)));
  function move(i, by) {
    const next = [...list];
    next.splice(i + by, 0, ...next.splice(i, 1));
    onChange(next);
    setOpen(i + by);
  }
  return (
    <div class="b-items">
      {list.map((item, i) => (
        <details class="b-item" key={i} open={open === i} onToggle={(e) => { if (e.currentTarget.open) setOpen(i); else if (open === i) setOpen(null); }}>
          <summary><Icon name="chevron-right" size={17} />{plain(item.title || item.strong || item.label || item.caption || "") || `${field.item} ${i + 1}`}</summary>
          {open === i && <div>
            <Fields fields={field.fields} value={item} onChange={(v) => set(i, v)} ctx={ctx} />
            <div class="b-tools">
              <button type="button" disabled={!i} onClick={() => move(i, -1)}><Icon name="arrow-up" size={16} />Up</button>
              <button type="button" disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon name="arrow-down" size={16} />Down</button>
              <button type="button" class="red" onClick={() => { onChange(list.filter((_, n) => n !== i)); setOpen(null); }}><Icon name="trash-2" size={16} />Remove</button>
            </div>
          </div>}
        </details>
      ))}
      {list.length < (field.max ?? 60) && (
        <button type="button" class="button quiet" onClick={() => { onChange([...list, empty(field.fields, ctx.icons)]); setOpen(list.length); }}><Icon name="plus" size={17} />Add {field.item.toLowerCase()}</button>
      )}
    </div>
  );
}

function Input({ field, value, onChange, ctx, inputId }) {
  const text = (e) => onChange(e.target.value);
  // Kept as typed text so an empty line doesn't vanish while someone is still writing.
  const [draft, setDraft] = useState(() => (field.type === "lines" ? (value ?? []).join("\n") : ""));
  switch (field.type) {
    case "textarea": return <textarea id={inputId} rows={field.rows ?? 4} value={value ?? ""} onInput={text} />;
    case "rich": return <Rich value={value ?? ""} label={field.label} onChange={onChange} />;
    case "image": return <Picture value={value} onChange={onChange} pictures={ctx.pictures} label={field.label} />;
    case "items": return <Items field={field} value={value} onChange={onChange} ctx={ctx} />;
    case "lines": return <><textarea id={inputId} rows={5} value={draft} onInput={(e) => { setDraft(e.target.value); onChange(e.target.value.split("\n").map((l) => l.trim()).filter(Boolean)); }} /><p class="help">One per line.</p></>;
    case "select": return <select id={inputId} value={value} onChange={text}>{field.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>;
    case "icon": return (
      <div class="icon-field" role="radiogroup" aria-label={field.label}>
        {ctx.icons.map((name) => <label key={name} title={name}><input type="radio" name={inputId} aria-label={name} checked={value === name} onChange={() => onChange(name)} /><Icon name={name} size={19} /></label>)}
      </div>
    );
    default: return <input id={inputId} value={value ?? ""} maxLength={field.type === "link" ? 500 : 400} list={field.type === "link" ? "page-links" : undefined} placeholder={field.type === "link" ? "/contact or https://" : undefined} onInput={text} />;
  }
}

function Fields({ fields, value, onChange, ctx }) {
  const prefix = useMemo(id, []);
  const latest = useRef();
  latest.current = value;
  return fields.map((field) => {
    const inputId = `${prefix}-${field.name}`;
    const set = (v) => onChange({ ...latest.current, [field.name]: v });
    if (field.type === "toggle")
      return <div class="field check" key={field.name}><label><input type="checkbox" class="switch" checked={!!value[field.name]} onChange={(e) => set(e.target.checked)} /><span>{field.label}</span></label></div>;
    const single = !["rich", "image", "items", "icon"].includes(field.type);
    return (
      <div class="field" key={field.name}>
        <label for={single ? inputId : undefined}>{field.label}</label>
        <Input field={field} value={value[field.name]} onChange={set} ctx={ctx} inputId={inputId} />
        {field.help && <p class="help">{field.help}</p>}
      </div>
    );
  });
}

const INTRO = [
  { name: "show_intro", label: "Show the page heading", type: "toggle" },
  { name: "eyebrow", label: "Small text above the heading", type: "text" },
  { name: "heading", label: "Heading", type: "text" },
  { name: "intro", label: "Introduction", type: "textarea" },
];
const SHARING = [
  { name: "seo_title", label: "Title in search results", type: "text" },
  { name: "seo_description", label: "Description in search results", type: "textarea", help: "One or two sentences, up to about 155 characters." },
  { name: "share_image", label: "Picture when shared on social media", type: "image" },
];

function Section({ icon, name, line, isOpen, toggle, children, className = "", head, ...rest }) {
  return (
    <section class={`b-section ${isOpen ? "open" : ""} ${className}`} {...rest}>
      <div class="b-head">{head}<button type="button" class="b-name" aria-expanded={isOpen} onClick={toggle}><Icon name={icon} size={20} /><span><b>{name}</b><small>{line}</small></span></button></div>
      {isOpen && <div class="b-fields">{children}</div>}
    </section>
  );
}

function Preview({ config, device, frame, waiting, reload }) {
  return (
    <div class={`b-preview ${device}`}>
      <iframe ref={frame} src={config.preview} title="Preview of the page" />
      {waiting && <div class="b-waiting"><h2>{waiting === "slow" ? "The preview isn't loading" : "Loading the preview"}</h2>{waiting === "slow" && <><p>Start the website so it can be shown here. You can keep editing and publishing without it. Expected address: {config.site}</p><p><button type="button" class="button quiet" onClick={reload}>Try again</button></p></>}</div>}
    </div>
  );
}

export function Builder({ config }) {
  const [page, setPage] = useState(config.state);
  const [content, setContent] = useState(config.state.content);
  const [open, setOpen] = useState(null);
  const [saving, setSaving] = useState("saved"); // saved, waiting, saving, failed
  const [alert, setAlert] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [device, setDevice] = useState("desktop");
  const [tab, setTab] = useState("edit");
  const [removed, setRemoved] = useState(null);
  const [waiting, setWaiting] = useState("loading");
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0); // Rebuilds the fields after content is replaced.
  const frame = useRef();
  const pictures = useRef(config.state.pictures);
  const live = useRef({ content: config.state.content, stamp: config.state.stamp, dirty: false, timer: 0, running: null, stopped: false });
  const ctx = { icons: config.icons, pictures };

  const tell = useCallback((message) => frame.current?.contentWindow?.postMessage(message, config.site), []);
  const blocks = content.blocks ?? [];

  function apply(state, replace) {
    live.current.stamp = state.stamp;
    Object.assign(pictures.current, state.pictures);
    setPage(state);
    if (replace) {
      live.current.content = state.content;
      setContent(state.content);
      setVersion((v) => v + 1);
    }
    tell({ type: "cms:refresh" });
  }

  /** Saves the draft. Requests never overlap, and anything typed meanwhile is saved straight after. */
  const save = useCallback(async () => {
    const l = live.current;
    clearTimeout(l.timer);
    if (l.running) await l.running;
    if (!l.dirty || l.stopped) return !l.stopped;
    l.dirty = false;
    setSaving("saving");
    l.running = api(config.urls.draft, { stamp: l.stamp, content: l.content }).then(
      (state) => { apply(state, false); setAlert(null); setSaving(l.dirty ? "waiting" : "saved"); return true; },
      (error) => {
        l.dirty = true;
        l.stopped = !!error.status && error.status !== 500;
        setSaving("failed");
        setAlert({ text: error.message, reload: error.status === 409 });
        if (!l.stopped) l.timer = setTimeout(save, 6000);
        return false;
      },
    );
    const ok = await l.running;
    l.running = null;
    return ok;
  }, []);

  function change(next) {
    const l = live.current;
    l.content = next;
    l.dirty = true;
    setContent(next);
    setSaving("waiting");
    clearTimeout(l.timer);
    if (!l.stopped) l.timer = setTimeout(save, 800);
  }
  const setBlocks = (next) => change({ ...live.current.content, blocks: next });
  const setBlock = (key, value) => setBlocks(live.current.content.blocks.map((b) => (b.id === key ? value : b)));

  async function act(url, extra, replace) {
    setBusy(true);
    try {
      if (live.current.dirty && !(await save())) return false;
      if (live.current.running) await live.current.running;
      apply(await api(url, { stamp: live.current.stamp, ...extra }), replace);
      setAlert(null);
      return true;
    } catch (e) {
      setAlert({ text: e.message, reload: e.status === 409 });
      return false;
    } finally {
      setBusy(false);
    }
  }

  function select(key) {
    setOpen(key);
    if (key) {
      tell({ type: "cms:focus", id: key });
      requestAnimationFrame(() => document.getElementById(`section-${key}`)?.scrollIntoView({ block: "start" }));
    }
  }
  function add(type) {
    const block = { id: id(), type, hidden: false, ...empty(config.blocks[type].fields, config.icons) };
    const at = dialog.at ?? blocks.length;
    setBlocks([...blocks.slice(0, at), block, ...blocks.slice(at)]);
    setDialog(null);
    setOpen(block.id);
    save().then(() => setTimeout(() => select(block.id), 500));
  }
  function move(i, by) {
    if (i + by < 0 || i + by >= blocks.length) return;
    const next = [...blocks];
    next.splice(i + by, 0, ...next.splice(i, 1));
    setBlocks(next);
  }
  function remove(i) {
    setRemoved({ block: blocks[i], at: i });
    setBlocks(blocks.filter((_, n) => n !== i));
  }

  useEffect(() => {
    const leave = (e) => { if (live.current.dirty || live.current.running) e.preventDefault(); };
    const hear = (e) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== config.site) return;
      if (e.data?.type === "cms:ready") {
        setWaiting(null);
        // Anything saved while the preview was still loading was missed, so ask it to catch up.
        if (live.current.stamp !== config.state.stamp) tell({ type: "cms:refresh" });
      }
      if (e.data?.type === "cms:select") { setTab("edit"); select(String(e.data.id)); }
    };
    const slow = setTimeout(() => setWaiting((w) => w && "slow"), 12000);
    addEventListener("beforeunload", leave);
    addEventListener("message", hear);
    return () => { clearTimeout(slow); removeEventListener("beforeunload", leave); removeEventListener("message", hear); };
  }, []);
  function reload() {
    setWaiting("loading");
    frame.current.src = config.preview;
    setTimeout(() => setWaiting((w) => w && "slow"), 12000);
  }

  const drag = useRef(null);
  const canPublish = page.status !== "live" || saving !== "saved";
  const words = { saved: "All changes saved", waiting: "Saving", saving: "Saving", failed: "Not saved" }[saving];
  const groups = Object.groupBy(Object.entries(config.blocks), ([, b]) => b.group);

  return (
    <div class="builder" data-tab={tab}>
      <header class="b-bar">
        <a class="icon-button" href={config.back} aria-label="Back to pages"><Icon name="arrow-left" size={22} /></a>
        <button type="button" class="b-title" title="Page name and address" onClick={() => setDialog({ kind: "details" })}><b>{page.name}</b><span>{page.path}</span></button>
        <div class="b-state" role="status"><Icon name={saving === "failed" ? "circle-alert" : saving === "saved" ? "check" : "history"} size={18} /><span>{words}</span></div>
        <div class="devices" role="group" aria-label="Preview size">
          {[["desktop", "monitor", "Desktop"], ["tablet", "tablet", "Tablet"], ["phone", "smartphone", "Phone"]].map(([key, icon, label]) => (
            <button key={key} type="button" class="icon-button" aria-label={label} title={label} aria-pressed={device === key} onClick={() => setDevice(key)}><Icon name={icon} /></button>
          ))}
        </div>
        <button type="button" class="button quiet" aria-label="History" onClick={async () => { try { setDialog({ kind: "history", ...(await api(config.urls.versions)) }); } catch (e) { setAlert({ text: e.message }); } }}><Icon name="history" size={18} /><span class="history-label">History</span></button>
        <button type="button" class="button" disabled={!canPublish || busy || live.current.stopped} onClick={async () => { if (await act(config.urls.publish, {}, false)) setDialog({ kind: "published" }); }}>Publish</button>
      </header>
      <div class="b-tabs" role="group" aria-label="View">
        <button type="button" aria-pressed={tab === "edit"} onClick={() => setTab("edit")}>Edit</button>
        <button type="button" aria-pressed={tab === "preview"} onClick={() => setTab("preview")}>Preview</button>
      </div>
      <div class="b-panel">
        {alert && <div class="b-alert" role="alert">{alert.text}{alert.reload && <button type="button" class="button quiet" onClick={() => { live.current.dirty = false; location.reload(); }}>Reload</button>}</div>}
        {removed && <div class="b-alert" role="status">{config.blocks[removed.block.type].name} removed.<button type="button" class="button quiet" onClick={() => { const next = [...blocks]; next.splice(removed.at, 0, removed.block); setBlocks(next); setRemoved(null); }}><Icon name="undo-2" size={17} />Undo</button></div>}
        <Section key={`intro${version}`} icon="type" name="Page heading" line={content.show_intro ? content.heading : "Hidden on this page"} isOpen={open === "intro"} toggle={() => setOpen(open === "intro" ? null : "intro")}>
          <Fields fields={INTRO} value={content} onChange={(v) => change({ ...live.current.content, ...v, blocks: live.current.content.blocks })} ctx={ctx} />
        </Section>
        {blocks.map((block, i) => {
          const spec = config.blocks[block.type];
          return (
            <Section key={`${block.id}${version}`} id={`section-${block.id}`} icon={spec.icon} name={spec.name} line={block.hidden ? "Hidden on the website" : summary(block, spec)}
              className={block.hidden ? "off" : ""} isOpen={open === block.id} toggle={() => (open === block.id ? setOpen(null) : select(block.id))}
              onDragOver={(e) => { if (drag.current !== null) e.preventDefault(); }}
              onDrop={(e) => { e.preventDefault(); if (drag.current !== null && drag.current !== i) move(drag.current, i - drag.current); drag.current = null; }}
              head={<><span class="grip" draggable aria-hidden="true" onDragStart={(e) => { drag.current = i; e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", block.id); }} onDragEnd={() => { drag.current = null; }}><Icon name="grip-vertical" size={18} /></span></>}>
              {spec.source && <p class="b-note">This section fills itself from <a href={`/admin/content/${spec.source}/`} target="_blank" rel="noopener">your {spec.source === "faqs" ? "questions" : spec.source}</a>. Edit them there.</p>}
              <Fields fields={spec.fields} value={block} onChange={(v) => setBlock(block.id, v)} ctx={ctx} />
              <div class="b-tools">
                <button type="button" disabled={!i} onClick={() => move(i, -1)}><Icon name="arrow-up" size={16} />Up</button>
                <button type="button" disabled={i === blocks.length - 1} onClick={() => move(i, 1)}><Icon name="arrow-down" size={16} />Down</button>
                <button type="button" onClick={() => setBlock(block.id, { ...block, hidden: !block.hidden })}><Icon name={block.hidden ? "eye" : "eye-off"} size={16} />{block.hidden ? "Show" : "Hide"}</button>
                <button type="button" onClick={() => { const copy = { ...structuredClone(block), id: id() }; setBlocks([...blocks.slice(0, i + 1), copy, ...blocks.slice(i + 1)]); setOpen(copy.id); }}><Icon name="copy" size={16} />Copy</button>
                <button type="button" onClick={() => setDialog({ kind: "add", at: i + 1 })}><Icon name="plus" size={16} />Add below</button>
                <button type="button" class="red" onClick={() => remove(i)}><Icon name="trash-2" size={16} />Remove</button>
              </div>
            </Section>
          );
        })}
        <Section key={`share${version}`} icon="search" name="Search and sharing" line={content.seo_title || "How this page appears on Google"} isOpen={open === "share"} toggle={() => setOpen(open === "share" ? null : "share")}>
          <Fields fields={SHARING} value={content} onChange={(v) => change({ ...live.current.content, ...v, blocks: live.current.content.blocks })} ctx={ctx} />
        </Section>
        <button type="button" class="button b-add" onClick={() => setDialog({ kind: "add" })}><Icon name="plus" size={18} />Add section</button>
        <datalist id="page-links">{config.paths.map(([path, name]) => <option key={path} value={path}>{name}</option>)}</datalist>
      </div>
      <Preview config={config} device={device} frame={frame} waiting={waiting} reload={reload} />

      {dialog?.kind === "add" && (
        <Dialog title="Add a section" className="chooser" onClose={() => setDialog(null)}>
          {Object.entries(groups).map(([group, list]) => (
            <div key={group}><h3>{group}</h3><div class="choices">
              {list.map(([type, spec]) => <button key={type} type="button" onClick={() => add(type)}><Icon name={spec.icon} size={21} /><span><b>{spec.name}</b><span>{spec.about}</span></span></button>)}
            </div></div>
          ))}
        </Dialog>
      )}
      {dialog?.kind === "published" && (
        <Dialog title={`${page.name} is live`} onClose={() => setDialog(null)}>
          <p class="muted">Visitors can see your changes now.</p>
          <div class="actions"><button type="button" class="button quiet" onClick={() => setDialog(null)}>Keep editing</button><a class="button" href={config.site + page.path} target="_blank" rel="noopener">See the page</a></div>
        </Dialog>
      )}
      {dialog?.kind === "history" && (
        <Dialog title="Earlier versions" onClose={() => setDialog(null)}>
          <p class="muted">Restoring brings a version back as a draft. Nothing changes on the website until you publish.</p>
          {page.status === "changed" && <div class="actions"><button type="button" class="button danger" onClick={async () => { if (await act(config.urls.discard, {}, true)) setDialog(null); }}>Discard unpublished changes</button></div>}
          <ul class="versions">
            {dialog.versions.map((v, i) => <li key={v.id}><span><b>{v.when}</b><span>{v.who}</span></span>{i === 0 && page.status !== "draft" ? <span class="badge good">Live</span> : <button type="button" class="button quiet" disabled={busy} onClick={async () => { if (await act(config.urls.versions, { version: v.id }, true)) setDialog(null); }}>Restore</button>}</li>)}
            {!dialog.versions.length && <li>Versions are kept each time you publish.</li>}
          </ul>
        </Dialog>
      )}
      {dialog?.kind === "details" && <Details page={page} config={config} alert={alert} busy={busy} close={() => setDialog(null)} act={act} live={live} />}
    </div>
  );
}

function Details({ page, config, alert, busy, close, act, live }) {
  const [name, setName] = useState(page.name);
  const [path, setPath] = useState(page.path);
  async function submit(e) {
    e.preventDefault();
    if (await act(config.urls.details, { name, path }, false)) {
      if (path !== page.path) location.reload();
      else close();
    }
  }
  return (
    <Dialog title="Page details" onClose={close}>
      <form onSubmit={submit}>
        {alert && <p class="form-error" role="alert">{alert.text}</p>}
        <div class="field"><label for="d-name">Page name</label><input id="d-name" value={name} required maxLength={100} onInput={(e) => setName(e.target.value)} /></div>
        <div class="field"><label for="d-path">Web address</label><input id="d-path" value={path} disabled={page.system} onInput={(e) => setPath(e.target.value)} />{page.system && <p class="help">The website relies on this address, so it can't change.</p>}</div>
        <div class="actions">
          {!page.system && page.status !== "draft" && <button type="button" class="button danger" disabled={busy} onClick={async () => { if (await act(config.urls.unpublish, {}, false)) close(); }}>Take offline</button>}
          {!page.system && page.status === "draft" && <button type="button" class="button danger" onClick={() => { if (confirm(`Delete ${page.name}? This can't be undone.`)) { live.current.dirty = false; document.getElementById("delete-page").submit(); } }}>Delete page</button>}
          <button type="button" class="button quiet" onClick={close}>Cancel</button><button class="button" disabled={busy}>Save</button>
        </div>
      </form>
    </Dialog>
  );
}
