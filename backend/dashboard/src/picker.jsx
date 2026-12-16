import { render } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { Icon } from "./icon.jsx";
import { api, uploadFiles } from "./lib.js";

function Picker({ finish }) {
  const dialog = useRef();
  const [query, setQuery] = useState("");
  const [items, setItems] = useState(null);
  const [page, setPage] = useState(1);
  const [more, setMore] = useState(false);
  const [note, setNote] = useState("");
  const latest = useRef(0);

  useEffect(() => dialog.current.showModal(), []);
  async function load(next) {
    const turn = ++latest.current;
    try {
      const data = await api(`/admin/media/list/?kind=image&page=${next}&q=${encodeURIComponent(query)}`);
      if (turn !== latest.current) return;
      setItems((old) => (next === 1 ? data.items : [...old, ...data.items]));
      setMore(data.more);
      setPage(next);
    } catch (e) {
      setNote(e.message);
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => load(1), query ? 250 : 0);
    return () => clearTimeout(timer);
  }, [query]);
  async function upload(e) {
    const { done, problems } = await uploadFiles(e.target.files, setNote);
    const picture = done.find((m) => m.kind === "image");
    if (picture && !problems.length) return finish(picture);
    setNote(problems.join(" ") || "Choose a picture, not a document.");
    load(1);
  }
  return (
    <dialog ref={dialog} class="picker" aria-label="Choose a picture" onClose={() => finish(null)}>
      <div class="picker-head">
        <h2>Choose a picture</h2>
        <button type="button" class="icon-button" aria-label="Close" onClick={() => finish(null)}><Icon name="x" size={22} /></button>
      </div>
      <div class="picker-tools">
        <div class="search"><Icon name="search" size={18} /><input type="search" placeholder="Search pictures" aria-label="Search pictures" value={query} onInput={(e) => setQuery(e.target.value)} /></div>
        <label class="button"><input type="file" accept="image/jpeg,image/png,image/webp,image/gif" onChange={upload} /><Icon name="upload" size={18} />Upload new</label>
      </div>
      <div class="picker-body">
        {note && <p class="b-note" role="status">{note}</p>}
        {items?.length === 0 && <p class="muted">No pictures found. Upload one to use it here.</p>}
        <ul class="media-grid">
          {items?.map((m) => (
            <li key={m.id}><button type="button" onClick={() => finish(m)}><img src={m.url} alt={m.alt} loading="lazy" /><span>{m.title}</span></button></li>
          ))}
        </ul>
        {more && <button type="button" class="button quiet" onClick={() => load(page + 1)}>Show more</button>}
      </div>
    </dialog>
  );
}

/** Opens the library and resolves to the chosen picture, or null. */
export function pickPicture() {
  return new Promise((resolve) => {
    const host = document.body.appendChild(document.createElement("div"));
    let open = true;
    render(<Picker finish={(item) => {
      if (!open) return;
      open = false;
      render(null, host);
      host.remove();
      resolve(item);
    }} />, host);
  });
}
