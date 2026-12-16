import { render } from "preact";
import { Builder } from "./builder.jsx";
import { api, uploadFiles } from "./lib.js";
import { pickPicture } from "./picker.jsx";
import { Rich } from "./rich.jsx";

const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// Menu on small screens
const toggle = document.querySelector("[data-nav-toggle]");
toggle?.addEventListener("click", () => {
  const open = document.getElementById("nav").classList.toggle("open");
  toggle.setAttribute("aria-expanded", open);
  toggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
});
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && toggle?.getAttribute("aria-expanded") === "true") { toggle.click(); toggle.focus(); }
});

// Forms: warn before losing edits, and confirm anything that can't be undone
let edited = false;
for (const form of $$("[data-guard]")) {
  form.addEventListener("input", () => { edited = true; });
  form.addEventListener("submit", () => { edited = false; });
}
addEventListener("beforeunload", (e) => { if (edited) e.preventDefault(); });
for (const button of $$("[data-confirm]")) {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    const dialog = document.createElement("dialog");
    dialog.innerHTML = '<h2></h2><div class="actions"><button type="button" class="button quiet">Cancel</button><button type="button" class="button"></button></div>';
    dialog.querySelector("h2").textContent = button.dataset.confirm;
    const [cancel, go] = dialog.querySelectorAll("button");
    go.textContent = button.textContent.trim();
    cancel.onclick = () => dialog.close();
    go.onclick = () => { edited = false; document.getElementById(button.getAttribute("form")).submit(); };
    dialog.onclose = () => { dialog.remove(); button.focus(); };
    document.body.append(dialog);
    dialog.showModal();
  });
}

for (const field of $$("[data-image-field]")) {
  const input = field.querySelector("input"), preview = field.querySelector(".image-preview");
  const remove = field.querySelector("[data-remove]");
  function show(item) {
    input.value = item?.id ?? "";
    const child = document.createElement(item ? "img" : "span");
    if (item) { child.src = item.url; child.alt = item.alt; } else child.textContent = "No picture yet";
    preview.replaceChildren(child);
    remove.hidden = !item;
    edited = true;
  }
  field.querySelector("[data-choose]").onclick = async () => { const item = await pickPicture(); if (item) show(item); };
  remove.onclick = () => show(null);
}
for (const field of $$("[data-rich]")) {
  const area = field.querySelector("textarea");
  const host = document.createElement("div");
  field.replaceWith(host);
  host.after(area);
  render(<Rich value={area.value} label="Text" onChange={(html) => { area.value = html; edited = true; }} />, host);
}

// Ordering. A menu's links travel with it.
for (const box of $$("[data-sort]")) {
  const save = () => api(box.dataset.sort, { ids: $$("li[data-id]", box).map((li) => Number(li.dataset.id)) }).catch((e) => alert(e.message));
  const family = (li) => [li, ...$$("li", li.parentElement).filter((x) => x.dataset.parent === li.dataset.id)];
  const peers = (li) => $$("li", li.parentElement).filter((x) => (x.dataset.parent ?? "") === (li.dataset.parent ?? ""));
  function place(li, target, after) {
    if (li === target || li.parentElement !== target.parentElement || !peers(li).includes(target)) return false;
    const group = family(li);
    if (after) family(target).at(-1).after(...group); else target.before(...group);
    return true;
  }
  box.addEventListener("click", (e) => {
    const button = e.target.closest("[data-move]");
    if (!button) return;
    const li = button.closest("li"), by = Number(button.dataset.move), list = peers(li);
    const target = list[list.indexOf(li) + by];
    if (target && place(li, target, by > 0)) { button.focus(); save(); }
  });
  let held = null, moved = false;
  for (const grip of $$(".grip", box)) {
    grip.draggable = true;
    const li = grip.closest("li");
    grip.addEventListener("dragstart", (e) => { held = li; moved = false; li.classList.add("dragging"); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setDragImage(li, 20, 20); });
    grip.addEventListener("dragend", () => { li.classList.remove("dragging"); held = null; if (moved) save(); });
    li.addEventListener("dragover", (e) => {
      if (!held) return;
      e.preventDefault();
      const r = li.getBoundingClientRect();
      moved = place(held, li, e.clientY > r.top + r.height / 2) || moved;
    });
  }
}

// Uploads
for (const drop of $$("[data-drop]")) {
  const input = drop.querySelector("input"), status = drop.querySelector("p");
  for (const name of ["dragenter", "dragover"]) drop.addEventListener(name, () => drop.classList.add("over"));
  for (const name of ["dragleave", "drop"]) drop.addEventListener(name, () => drop.classList.remove("over"));
  input.addEventListener("change", async () => {
    const { done, problems } = await uploadFiles(input.files, (text) => { status.textContent = text; });
    input.value = "";
    status.textContent = problems.join(" ");
    if (done.length && !problems.length) location.href = location.pathname;
  });
}

// Chart: hover, touch or arrow keys read out one day
for (const chart of $$("[data-chart]")) {
  const svg = chart.querySelector("svg"), hover = chart.querySelector(".hover"), tip = chart.querySelector(".tip");
  const rows = $$("tbody tr", chart);
  let at = rows.length - 1;
  function show(i) {
    at = Math.max(0, Math.min(rows.length - 1, i));
    const { x, y } = rows[at].dataset, [day, count] = rows[at].cells;
    hover.removeAttribute("hidden");
    hover.firstElementChild.setAttribute("x1", x); hover.firstElementChild.setAttribute("x2", x);
    hover.lastElementChild.setAttribute("cx", x); hover.lastElementChild.setAttribute("cy", y);
    tip.hidden = false;
    const value = document.createElement("b");
    value.textContent = `${count.textContent} views`;
    tip.replaceChildren(value, day.textContent);
    const box = svg.getBoundingClientRect(), scale = box.width / 784;
    tip.style.left = `${Math.max(0, Math.min(box.width - tip.offsetWidth, (Number(x) + 44) * scale - tip.offsetWidth / 2))}px`;
    tip.style.top = `${Math.max(-8, (Number(y) + 10) * scale - tip.offsetHeight - 14)}px`;
  }
  const hide = () => { hover.setAttribute("hidden", ""); tip.hidden = true; };
  svg.addEventListener("pointermove", (e) => { const b = svg.getBoundingClientRect(); show(Math.round((((e.clientX - b.left) / b.width) * 784 - 44) / (720 / (rows.length - 1)))); });
  svg.addEventListener("pointerleave", hide);
  chart.addEventListener("blur", hide);
  chart.addEventListener("keydown", (e) => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by && e.target === chart) { e.preventDefault(); show(tip.hidden ? at : at + by); } });
}

// Applicants: drop a card on a stage to move it. Opening the card does the same without dragging.
for (const select of $$("[data-submit]")) select.addEventListener("change", () => select.form.submit());
for (const board of $$("[data-board]")) {
  let card = null;
  const count = (lane, by) => { const n = lane.querySelector("h2 span"); n.textContent = Number(n.textContent) + by; };
  board.addEventListener("dragstart", (e) => { card = e.target.closest(".person-card"); card?.classList.add("dragging"); if (card) e.dataTransfer.effectAllowed = "move"; });
  board.addEventListener("dragend", () => { card?.classList.remove("dragging"); card = null; $$(".over", board).forEach((l) => l.classList.remove("over")); });
  for (const lane of $$(".lane", board)) {
    lane.addEventListener("dragover", (e) => { if (!card) return; e.preventDefault(); $$(".over", board).forEach((l) => l !== lane && l.classList.remove("over")); lane.classList.add("over"); });
    lane.addEventListener("drop", async (e) => {
      if (!card) return;
      e.preventDefault();
      const item = card.closest("li"), from = card.closest(".lane"), before = item.nextSibling, list = item.parentElement;
      if (from === lane) return;
      lane.querySelector("ul").prepend(item);
      count(from, -1); count(lane, 1);
      try {
        await api(card.dataset.url, { stage: lane.dataset.stage });
      } catch (error) {
        list.insertBefore(item, before);
        count(from, 1); count(lane, -1);
        alert(error.message);
      }
    });
  }
}

const host = document.getElementById("builder");
if (host) {
  host.replaceChildren();
  render(<Builder config={JSON.parse(document.getElementById("builder-config").textContent)} />, host);
}
