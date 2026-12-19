import { controlScale, controlBox } from "./control-geometry.js";
import { tr } from "../i18n.js";
import type { IgnorancePlugin } from "../plugin-types.js";
import { Notice, Menu, MarkdownView } from "obsidian";
import { Decoration, ViewPlugin, WidgetType, EditorView, type DecorationSet, type ViewUpdate } from "@codemirror/view";
import { StateEffect, type Line, type Range, type Text } from "@codemirror/state";
import { setIcon, UI_ICONS } from "./ui-icons.js";
import * as MermaidCore from "./mermaid-core.js";
import { showCopyFeedback } from "./copy-feedback";
import { holdScrollPosition, replaceOffsetsQuietly } from "./quiet-edit.js";
import { openLanguagePicker, fenceLanguage, withFenceLanguage } from "./language-picker.js";
import { createLanguageIcon } from "./language-icons.js";

const { buildMermaidDecorations, t } = MermaidCore;

function writingModeDefaults() {
  return { typewriterScroll: false, focusMode: false };
}


const DENSITIES = ["compact", "normal", "relaxed"];
const MIN_COLUMN_WIDTH = 48;
const DETENT_ENTER = 7;
const DETENT_LEAVE = 14;
/* A delimiter row must contain a pipe — without that test, YAML frontmatter
   fences and `---` rules counted as tables and shifted every stored width. */
function isTableDelimiter(line: string) {
  return line.includes("|") && /^[\s|:-]+$/.test(line) && line.includes("-");
}

// Delimiter-row line numbers of the last few documents: every table in a
// note asks, and rescanning the note for each one was quadratic.
const delimiterCache: { text: string; lines: number[] }[] = [];
function delimiterLines(text: string) {
  const hit = delimiterCache.find(entry => entry.text === text);
  if (hit) return hit.lines;
  const lines: number[] = [];
  text.split("\n").forEach((line: string, index: number) => { if (isTableDelimiter(line)) lines.push(index); });
  delimiterCache.unshift({ text, lines });
  delimiterCache.length = Math.min(delimiterCache.length, 3);
  return lines;
}

function tableOrdinal(text: string, lineStart: number) {
  const lines = delimiterLines(text);
  let low = 0, high = lines.length;
  while (low < high) { const mid = (low + high) >> 1; if (lines[mid] < lineStart) low = mid + 1; else high = mid; }
  return low;
}

function headerCells(table: HTMLElement): HTMLElement[] {
  const row = table.querySelector("thead > tr") || table.querySelector("tr");
  return row ? [...row.children] as HTMLElement[] : [];
}

function tableRows(table: HTMLElement): HTMLElement[] {
  return [...table.querySelectorAll<HTMLElement>(":scope > thead > tr, :scope > tbody > tr, :scope > tr")];
}

const MIN_ROW_HEIGHT = 24;

/* --------------------------------------------------------------------------
 * Table sizes as CSS rules
 *
 * Sizes are not written onto cells. Obsidian's Live Preview table widget calls
 * lockDimensions() and then removeAttribute("style") on the cell being edited,
 * which wipes any inline size, and it rebuilds its DOM freely. A stylesheet
 * keyed by a data attribute survives both: re-tagging a rebuilt table is
 * enough to bring its sizes back.
 * -------------------------------------------------------------------------- */

// Stored sizes of one table: pixel widths and heights by index, and how many columns it has.
interface TableSizes {
  cols?: number[];
  rows?: number[];
  columnCount?: number;
}

class TableSizeStyles {
  el: HTMLStyleElement;
  sizes: Map<string, { sizes: TableSizes; rowMap: string[] }>;

  constructor() {
    this.el = createEl("style");
    this.el.id = "ibt-sizes";
    document.head.appendChild(this.el);
    this.sizes = new Map();
  }

  set(key: string, sizes: TableSizes, rowMap: string[]) {
    this.sizes.set(key, { sizes, rowMap });
    this.render();
  }

  render() {
    const rules: string[] = [];
    for (const [key, { sizes, rowMap }] of this.sizes) {
      const scope = `table[data-ibt-key="${key}"]`;
      // Auto table layout never lets a cell shrink below its content, so a
      // width is only a request there. Once every column has one, switch to a
      // fixed layout with an explicit total: then the widths are the law.
      const cols = sizes.cols || [];
      const count = sizes.columnCount || cols.length;
      if (count && cols.length >= count && cols.slice(0, count).every(Boolean)) {
        const total = cols.slice(0, count).reduce((sum: number, width: number) => sum + width, 0);
        rules.push(`${scope} { table-layout: fixed !important; width: ${total}px !important; min-width: 0 !important; max-width: none !important; }`);
      }
      cols.forEach((width: number, index: number) => {
        if (!width) return;
        rules.push(`${scope} > * > tr > :nth-child(${index + 1}) { width: ${width}px !important; min-width: ${width}px !important; max-width: ${width}px !important; }`);
      });
      (sizes.rows || []).forEach((height: number, index: number) => {
        if (!height || !rowMap?.[index]) return;
        rules.push(`${scope} > ${rowMap[index]} { height: ${height}px !important; }`);
      });
    }
    this.el.textContent = rules.join("\n");
  }

  destroy() {
    this.el.remove();
  }
}

function tableKey(path: string, ordinal: number) {
  let hash = 0;
  for (const char of `${path}#${ordinal}`) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return `t${(hash >>> 0).toString(36)}`;
}

/* nth-child selectors for each row, so a row rule survives a DOM rebuild. */
function rowSelectors(table: HTMLElement) {
  const counts = new Map<HTMLElement, number>();
  return tableRows(table).map(row => {
    const parent = row.parentElement;
    const section = parent.tagName.toLowerCase();
    const index = (counts.get(parent) ?? 0) + 1;
    counts.set(parent, index);
    return section === "table" ? `tr:nth-child(${index})` : `${section} > tr:nth-child(${index})`;
  });
}

/* --------------------------------------------------------------------------
 * Resize layer
 *
 * One absolutely positioned layer over the table carries every handle; cells
 * would clip them. Handles are kept and only moved — rebuilding mid-drag
 * destroyed the handle holding the pointer capture. A focus band shows exactly
 * which column or row a handle controls, on hover and throughout a drag.
 * -------------------------------------------------------------------------- */

// Callbacks the resize layer uses to read and store sizes; the plugin keeps them per table.
export interface TableResizeOptions {
  resize(axis: "col" | "row", index: number, size: number): void;
  reset(axis: "col" | "row", index: number): void;
  seedColumns(widths: number[]): void;
  commit(): void;
  isHolding?(): boolean;
  alignmentControl?(layer: HTMLElement): void;
}

type Axis = "col" | "row";

interface TableGeometry {
  cols: { start: number; end: number }[];
  rows: { start: number; end: number }[];
  width: number;
  height: number;
}

class TableResizeLayer {
  table: HTMLTableElement;
  options: TableResizeOptions;
  host: HTMLElement;
  onEnter: (event: PointerEvent) => void;
  touchOff: ((outside: PointerEvent) => void) | null;
  touchOffHandler: ((outside: PointerEvent) => void) | null;
  onLeave: (event: PointerEvent) => void;
  built: boolean;
  layer: HTMLDivElement;
  focus: HTMLDivElement;
  readout: HTMLDivElement;
  resizeObserver: ResizeObserver;
  geo: TableGeometry;
  stableCols: number[];
  active: { axis: Axis; index: number } | null;
  dragging: boolean;
  cancelDrag: (() => void) | null;
  onPageChange = () => { if (this.built) this.build(); };

  constructor(table: HTMLTableElement, options: TableResizeOptions) {
    this.table = table;
    this.options = options;
    this.host = table.parentElement;
    if (!this.host) return;
    // Everything else waits for the first hover: a long note has dozens of
    // tables, and reading styles or geometry for each one at render time
    // forced a layout per table.
    this.onEnter = event => {
      // Live Preview updates the widget's DOM in place when the source is edited (a block's own
      // position control does), which can drop the layer from its host or move the <table> into a
      // new .table-wrapper. Put the layer back, or nobody can see or reach it again.
      const host = this.table.parentElement;
      if (this.built && host && (host !== this.host || !this.layer.isConnected)) {
        this.host = host;
        if (getComputedStyle(host).position === "static") host.classList.add("ibt-host");
        host.appendChild(this.layer);
      }
      if (!this.built) this.setup();
      else this.build();
      this.layer.classList.add("is-visible");
      // Touch has no hover: a tap shows only the position button and keeps it until the next tap elsewhere.
      if (event?.pointerType === "touch" && !this.touchOff) {
        this.layer.classList.add("is-touch");
        this.touchOff = outside => {
          const target = outside.target as Node | null;
          if (this.layer.contains(target) || this.table.contains(target)) return;
          this.touchOff = null;
          document.removeEventListener("pointerdown", this.touchOffHandler, true);
          this.layer.classList.remove("is-visible", "is-touch");
        };
        this.touchOffHandler = this.touchOff;
        document.addEventListener("pointerdown", this.touchOffHandler, true);
      }
    };
    this.onLeave = event => {
      if (this.dragging || !this.layer || this.touchOff) return;
      const related = event.relatedTarget as Node | null;
      if (this.layer.contains(related) || this.table.contains(related)) return;
      this.layer.classList.remove("is-visible");
      this.showFocus(null);
    };
    table.addEventListener("pointerenter", this.onEnter);
    table.addEventListener("pointerleave", this.onLeave);
  }

  setup() {
    this.built = true;
    if (getComputedStyle(this.host).position === "static") this.host.classList.add("ibt-host");
    this.layer = createDiv();
    this.layer.className = "ibt-layer";
    this.focus = createDiv();
    this.focus.className = "ibt-focus";
    this.readout = createDiv();
    this.readout.className = "ibt-readout";
    this.layer.append(this.focus);
    document.body.appendChild(this.readout);
    this.host.appendChild(this.layer);
    this.options.alignmentControl?.(this.layer);
    this.mountSizeMenu();
    this.layer.addEventListener("pointerleave", this.onLeave);
    this.resizeObserver = new ResizeObserver(() => this.build());
    this.resizeObserver.observe(this.table);
    window.addEventListener("ibp-page-change", this.onPageChange);
    this.build();
  }

  /* One button for the quick sizing actions, beside the position button. */
  mountSizeMenu() {
    const button = createEl("button");
    button.type = "button";
    button.className = "ibt-size";
    button.title = tr("表格尺寸");
    button.setAttribute("aria-label", tr("表格尺寸"));
    setIcon(button, UI_ICONS.width);
    button.addEventListener("pointerdown", event => { event.preventDefault(); event.stopPropagation(); });
    button.addEventListener("click", event => {
      event.preventDefault(); event.stopPropagation();
      const menu = new Menu();
      const add = (title: string, icon: string, run: () => void) => menu.addItem(item => item.setTitle(title).setIcon(icon).onClick(() => { this.build(); run(); }));
      add(tr("所有列适应内容"), "lucide-between-vertical-start", () => this.fitAll());
      add(tr("等分列宽"), "lucide-columns-3", () => this.equalize());
      add(tr("撑满正文宽度"), "lucide-move-horizontal", () => this.fillWidth());
      menu.addSeparator();
      add(tr("所有行适应内容"), "lucide-between-horizontal-start", () => this.autoRows());
      add(tr("统一行高"), "lucide-rows-3", () => this.equalizeRows());
      menu.addSeparator();
      add(tr("重置列宽与行高"), "lucide-rotate-ccw", () => this.resetAll());
      // Modifier keys and double-click hints only make sense with a mouse.
      if (!document.body.classList.contains("is-mobile")) {
      menu.addSeparator();
      menu.addItem(item => item.setTitle(tr("拖动边线：默认吸附内容 · 按住 ⌥ 自由调整 · 按住 ⇧ 每次调整 10 像素")).setIcon("lucide-info").setDisabled(true));
      menu.addItem(item => item.setTitle(tr("双击边线：适应内容")).setIcon("lucide-info").setDisabled(true));
      }
      const box = button.getBoundingClientRect();
      menu.showAtPosition({ x: box.left, y: box.bottom + 4 });
    });
    this.layer.appendChild(button);
  }

  alive() {
    // A table detached for an instant while the widget updates must keep its listeners: only the
    // stale sweep in attachTable decides a layer is really gone.
    if (!this.table.isConnected) return false;
    if (this.layer?.isConnected) return true;
    // Live Preview updates the widget in place when the source changes (a block's own position
    // control does that) and can drop the layer from its host while the table stays. Destroying it
    // here removed the hover listeners too, so the table kept its marker and could never be
    // attached again. Put the layer back instead.
    const host = this.table.parentElement;
    if (!host || !this.layer) return false;
    this.host = host;
    if (getComputedStyle(host).position === "static") host.classList.add("ibt-host");
    host.appendChild(this.layer);
    return true;
  }

  destroy() {
    this.cancelDrag?.();
    if (this.touchOffHandler) document.removeEventListener("pointerdown", this.touchOffHandler, true);
    this.resizeObserver?.disconnect();
    window.removeEventListener("ibp-page-change", this.onPageChange);
    this.layer?.remove();
    this.readout?.remove();
    this.table.removeEventListener("pointerenter", this.onEnter);
    this.table.removeEventListener("pointerleave", this.onLeave);
  }

  geometry() {
    const rect = this.table.getBoundingClientRect();
    const scale = controlScale(this.host);
    const cols = headerCells(this.table).map(cell => {
      const box = cell.getBoundingClientRect();
      return { start: (box.left - rect.left) / scale, end: (box.right - rect.left) / scale };
    });
    const rows = tableRows(this.table).map(row => {
      const box = row.getBoundingClientRect();
      return { start: (box.top - rect.top) / scale, end: (box.bottom - rect.top) / scale };
    });
    return { rect, cols, rows };
  }

  build() {
    if (!this.alive()) return;
    const box = controlBox(this.table, this.host);
    const { cols, rows } = this.geometry();
    this.geo = { cols, rows, width: box.width, height: box.height };
    // Last widths seen while nothing was being edited: by the time an edit's
    // focus event arrives, the cell editor is already in and has widened its
    // column, so the hold must come from before that.
    if (!this.options.isHolding?.()) this.stableCols = cols.map(c => Math.round(c.end - c.start));
    Object.assign(this.layer.style, {
      left: `${box.left}px`,
      top: `${box.top}px`,
      width: `${box.width}px`,
      height: `${box.height}px`
    });
    const headerHeight = rows[0] ? rows[0].end - rows[0].start : 0;
    const firstWidth = cols[0] ? cols[0].end - cols[0].start : 0;
    this.layer.style.setProperty("--ibt-header-mid", `${headerHeight / 2}px`);
    this.layer.style.setProperty("--ibt-first-mid", `${Math.min(firstWidth / 2, 18)}px`);
    this.place("col", cols.map(c => c.end));
    this.place("row", rows.map(r => r.end));
    if (this.active) this.showFocus(this.active);
  }

  place(axis: Axis, edges: number[]) {
    const handles = [...this.layer.querySelectorAll<HTMLElement>(`.ibt-handle.is-${axis}`)];
    while (handles.length < edges.length) handles.push(this.addHandle(axis, handles.length));
    while (handles.length > edges.length) handles.pop().remove();
    handles.forEach((handle, index) => {
      handle.style[axis === "col" ? "left" : "top"] = `${edges[index]}px`;
    });
  }

  addHandle(axis: Axis, index: number) {
    const handle = createDiv();
    handle.className = `ibt-handle is-${axis}`;
    handle.title = t(axis === "col" ? "resizeColumn" : "resizeRow");
    const target = { axis, index };
    handle.addEventListener("pointerenter", () => { if (!this.dragging) this.showFocus(target); });
    handle.addEventListener("pointerleave", () => { if (!this.dragging) this.showFocus(null); });
    handle.addEventListener("pointerdown", event => this.startDrag(event, axis, index, handle));
    handle.addEventListener("dblclick", event => {
      event.preventDefault();
      event.stopPropagation();
      // Like a spreadsheet: double-click a column edge to fit its widest text; a row edge returns to auto height.
      if (axis === "col") { this.options.seedColumns(this.geo.cols.map(c => Math.round(c.end - c.start))); this.options.resize("col", index, Math.max(MIN_COLUMN_WIDTH, this.measureFit(index))); this.options.commit(); }
      else this.options.reset(axis, index);
      this.build();
      this.pulse(handle);
    });
    this.layer.appendChild(handle);
    return handle;
  }

  /* The band over the column or row a handle resizes. */
  showFocus(target: { axis: Axis; index: number }) {
    this.active = target;
    if (!target || !this.geo) {
      this.focus.classList.remove("is-visible");
      return;
    }
    const span = (target.axis === "col" ? this.geo.cols : this.geo.rows)[target.index];
    if (!span) return;
    Object.assign(this.focus.style, target.axis === "col"
      ? { left: `${span.start}px`, width: `${span.end - span.start}px`, top: "0px", height: `${this.geo.height}px` }
      : { top: `${span.start}px`, height: `${span.end - span.start}px`, left: "0px", width: `${this.geo.width}px` });
    this.focus.classList.add("is-visible");
  }

  /* The widest unwrapped content of a column, measured on a hidden one-column copy so it is the
     width the column needs to show every cell on one line. */
  measureFit(index: number) {
    const probe = createEl("table");
    probe.className = this.table.className.replace(/\bibt-[\w-]+/g, "").trim();
    probe.addClass("ibt-width-probe");
    const body = probe.createTBody();
    for (const row of tableRows(this.table).slice(0, 120)) {
      const cell = row.children[index];
      if (!cell) continue;
      const clone = cell.cloneNode(true) as HTMLElement;
      clone.removeAttribute("colspan");
      clone.addClass("ibt-width-probe-cell");
      body.insertRow().appendChild(clone);
    }
    this.host.appendChild(probe);
    const width = Math.ceil(probe.getBoundingClientRect().width / controlScale(probe));
    probe.remove();
    return Math.min(1600, width);
  }

  /* The height a row needs at its current column widths: its tallest cell's content plus that
     cell's own padding and borders. Reading the content with a Range ignores any height the row
     was stretched to, so it works after a row has been resized. */
  measureRowFit(index: number) {
    const row = tableRows(this.table)[index];
    if (!row) return MIN_ROW_HEIGHT;
    let tallest = 0;
    for (const cell of row.children) {
      const style = getComputedStyle(cell);
      const range = document.createRange();
      range.selectNodeContents(cell);
      const content = range.getBoundingClientRect().height / controlScale(cell);
      // Collapsed borders are shared with the neighbouring rows, so each counts half.
      const extra = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0)
        + ((parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0)) / 2;
      tallest = Math.max(tallest, content + extra);
    }
    return Math.max(MIN_ROW_HEIGHT, Math.ceil(tallest));
  }

  // Every row to the tallest row's natural height.
  equalizeRows() {
    const heights = this.geo.rows.map((_, index: number) => this.measureRowFit(index));
    const tallest = Math.max(...heights, MIN_ROW_HEIGHT);
    this.geo.rows.forEach((_, index: number) => this.options.resize("row", index, tallest));
    this.options.commit();
    this.build();
    this.pulse(null);
  }

  autoRows() {
    this.geo.rows.forEach((_, index: number) => this.options.reset("row", index));
    this.options.commit();
    this.build();
    this.pulse(null);
  }

  currentWidths() { return this.geo.cols.map(c => Math.round(c.end - c.start)); }

  /* Apply a whole set of column widths at once (the quick actions). */
  setWidths(widths: number[]) {
    this.options.seedColumns(this.currentWidths());
    widths.forEach((width: number, index: number) => this.options.resize("col", index, Math.max(MIN_COLUMN_WIDTH, Math.round(width))));
    this.options.commit();
    this.build();
    this.pulse(null);
  }

  fitAll() { this.setWidths(this.geo.cols.map((_, index: number) => this.measureFit(index))); }

  equalize() {
    const total = this.currentWidths().reduce((sum: number, width: number) => sum + width, 0);
    this.setWidths(this.geo.cols.map(() => total / this.geo.cols.length));
  }

  // Scale the columns together so the table fills the text column.
  fillWidth() {
    const room = Math.floor(this.host.clientWidth);
    const widths = this.currentWidths(), total = widths.reduce((sum: number, width: number) => sum + width, 0);
    if (room > 0 && total > 0) this.setWidths(widths.map((width: number) => width * room / total));
  }

  resetAll() {
    this.geo.cols.forEach((_, index: number) => this.options.reset("col", index));
    this.geo.rows.forEach((_, index: number) => this.options.reset("row", index));
    this.build();
  }

  // A short "thunk" when a drag catches a detent, so the stop is felt as well as seen.
  pulse(handle: HTMLDivElement) {
    const targets: HTMLElement[] = [this.layer, handle].filter(Boolean);
    targets.forEach(node => { node.classList.remove("is-detent"); void node.offsetWidth; node.classList.add("is-detent"); });
    window.setTimeout(() => targets.forEach(node => node.classList.remove("is-detent")), 320);
    try { navigator.vibrate?.(8); } catch { /* vibration is unsupported or blocked: the stop is still shown */ }
  }

  startDrag(event: PointerEvent, axis: Axis, index: number, handle: HTMLDivElement) {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    const span = (axis === "col" ? this.geo.cols : this.geo.rows)[index];
    if (!span) return;

    // Seed every column from its rendered width, so the untouched columns do
    // not jump once widths start to be enforced.
    if (axis === "col") this.options.seedColumns(this.geo.cols.map(c => Math.round(c.end - c.start)));

    const start = axis === "col" ? event.clientX : event.clientY;
    const startSize = span.end - span.start;
    const scale = controlScale(this.host);
    const min = axis === "col" ? MIN_COLUMN_WIDTH : MIN_ROW_HEIGHT;

    this.dragging = true;
    this.showFocus({ axis, index });
    handle.classList.add("is-dragging");
    this.layer.classList.add("is-visible", "is-dragging");
    document.body.classList.add(axis === "col" ? "ibt-dragging-col" : "ibt-dragging-row");
    try { handle.setPointerCapture(event.pointerId); } catch { /* the pointer is already gone: the drag simply gets no capture */ }

    let size = Math.round(startSize);
    let frame = 0;
    // Columns catch on two stops: the width that shows the widest cell on one line, and an equal share.
    const marks = axis === "col" ? [
      { value: Math.max(min, this.measureFit(index)), label: tr("适应内容") },
      { value: Math.max(min, Math.round(this.geo.width / this.geo.cols.length)), label: tr("等分宽度") }
    ] : [
      // Rows stop at their natural height, and at the tallest row's height (a uniform table).
      { value: Math.max(min, this.measureRowFit(index)), label: tr("适应内容") },
      { value: Math.max(min, ...this.geo.rows.map((_, i: number) => this.measureRowFit(i))), label: tr("与最高行一致") }
    ];
    let stuck: { value: number; label: string } | null = null;
    const render = () => {
      frame = 0;
      this.options.resize(axis, index, size);
      this.build();
      this.readout.textContent = `${axis === "col" ? tr("列宽") : tr("行高")} ${size} 像素${stuck ? ` · ${stuck.label}` : ""}`;
      const box = handle.getBoundingClientRect();
      this.readout.style.left = `${Math.max(80, Math.min(window.innerWidth - 80, box.left))}px`;
      this.readout.style.top = `${Math.max(36, Math.min(window.innerHeight - 36, box.top))}px`;
      this.readout.classList.add("is-visible");
    };
    const onMove = (move: PointerEvent) => {
      const now = axis === "col" ? move.clientX : move.clientY;
      let target = Math.max(min, Math.round(startSize + (now - start) / scale));
      if (move.altKey) stuck = null;                                   // Alt: free drag, no stops
      else if (move.shiftKey) { target = Math.max(min, Math.round(target / 10) * 10); stuck = null; } // Shift: 10px grid
      else {
        let caught: { value: number; label: string } | null = null;
        for (const mark of marks) {
          // Sticky: it takes a little more pull to leave a stop than it took to reach it.
          if (Math.abs(target - mark.value) <= (stuck === mark ? DETENT_LEAVE : DETENT_ENTER)) { caught = mark; break; }
        }
        if (caught) target = caught.value;
        if (caught !== stuck) { stuck = caught; if (caught) this.pulse(handle); }
      }
      size = target;
      if (!frame) frame = window.requestAnimationFrame(render);
    };
    const onUp = () => {
      this.cancelDrag = null;
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
      if (frame) cancelAnimationFrame(frame);
      render();
      this.dragging = false;
      handle.classList.remove("is-dragging");
      this.layer.classList.remove("is-dragging");
      this.readout.classList.remove("is-visible");
      document.body.classList.remove("ibt-dragging-col", "ibt-dragging-row");
      this.options.commit();
      this.build();
    };
    document.addEventListener("pointermove", onMove, true);
    document.addEventListener("pointerup", onUp, true);
    document.addEventListener("pointercancel", onUp, true);
    this.cancelDrag = () => {
      document.removeEventListener("pointermove", onMove, true);
      document.removeEventListener("pointerup", onUp, true);
      document.removeEventListener("pointercancel", onUp, true);
      if (frame) cancelAnimationFrame(frame);
      this.dragging = false;
      document.body.classList.remove("ibt-dragging-col", "ibt-dragging-row");
      this.readout?.classList.remove("is-visible");
      this.cancelDrag = null;
    };
  }
}

const mermaidHighlighter = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) {
    this.decorations = buildMermaidDecorations(view);
  }

  update(update: ViewUpdate) {
    if (update.docChanged || update.viewportChanged) {
      this.decorations = buildMermaidDecorations(update.view);
    }
  }
}, {
  decorations: value => value.decorations
});

/* Live Preview draws a code block line by line, so the reading-view header
   cannot be attached. A copy button sits on the opening fence line instead
   and reads the fenced lines straight from the document when pressed. */
const FENCE_OPEN = /^\s*(`{3,}|~{3,})\s*([^\s`]*)/;

function fencedSource(doc: Text, openLine: number) {
  const opening = FENCE_OPEN.exec(doc.line(openLine).text);
  if (!opening) return null;
  const marker = opening[1];
  const closing = new RegExp(`^\\s*${marker[0] === "`" ? "`" : "~"}{${marker.length},}\\s*$`);
  const lines: string[] = [];
  for (let n = openLine + 1; n <= doc.lines; n += 1) {
    const text = doc.line(n).text;
    if (closing.test(text)) break;
    lines.push(text);
  }
  return lines.join("\n");
}

class CodeCopyWidget extends WidgetType {
  eq() { return true; }
  toDOM(view: EditorView) {
    const button = createEl("button");
    button.type = "button";
    button.className = "ibm-copy-source ibc-live-copy";
    button.title = t("copySource");
    button.setAttribute("aria-label", t("copySource"));
    setIcon(button, UI_ICONS.copy);
    // Keep the caret where it is: a click must not move into the fence line.
    button.addEventListener("mousedown", event => { event.preventDefault(); event.stopPropagation(); });
    button.addEventListener("click", event => {
      event.preventDefault();
      event.stopPropagation();
      void (async () => {
      try {
        const line = view.state.doc.lineAt(view.posAtDOM(button)).number;
        const source = fencedSource(view.state.doc, line);
        if (source === null) throw new Error("no fence");
        await navigator.clipboard.writeText(source);
        showCopyFeedback(button, t("copied"));
        new Notice(t("copied"));
      } catch {
        new Notice(t("copyFailed"));
      }
      })();
    });
    const actions = createSpan();
    actions.className = "ibc-live-actions";
    actions.appendChild(button);
    const align = createEl("button");
    align.type = "button"; align.className = "ibc-live-copy ibc-live-align";
    align.title = tr("代码块位置"); align.setAttribute("aria-label", tr("代码块位置"));
    setIcon(align, UI_ICONS.alignCenter);
    align.addEventListener("mousedown", e => { e.preventDefault(); e.stopPropagation(); });
    align.addEventListener("click", event => {
      event.preventDefault(); event.stopPropagation();
      const menu = new Menu();
      const line = () => view.state.doc.lineAt(view.posAtDOM(align));
      const current = line().text.match(/\{align=(left|center|right)\}/)?.[1] || "default";
      for (const [id, label] of [["default",tr("跟随默认")],["left",tr("居左")],["center",tr("居中")],["right",tr("居右")]]) menu.addItem(item => item.setTitle(label).setChecked(current === id).onClick(() => {
        const opening = line();
        if (!FENCE_OPEN.test(opening.text)) return;
        const clean = opening.text.replace(/\s*\{align=(?:left|center|right)\}/g, "").trimEnd();
        const insert = id === "default" ? clean : `${clean} {align=${id}}`;
        if (insert !== opening.text) {
          holdScrollPosition(align);
          replaceOffsetsQuietly(view, opening.from, opening.to, insert);
        }
      }));
      const box = align.getBoundingClientRect(); menu.showAtPosition({x:box.left,y:box.bottom+4});
    });
    actions.appendChild(align);
    return actions;
  }
  ignoreEvent() { return true; }
}

// The language icon at the left of a Live Preview code header, opposite the copy and position buttons.
class CodeLanguageIconWidget extends WidgetType {
  constructor(readonly language: string) { super(); }
  eq(other: CodeLanguageIconWidget) { return other.language === this.language; }
  toDOM() {
    const holder = createSpan();
    holder.className = "ibc-live-lang";
    holder.setAttribute("contenteditable", "false");
    holder.appendChild(createLanguageIcon(this.language));
    return holder;
  }
  ignoreEvent() { return true; }
}

// Line numbers come from the document, not the DOM: the editor only renders visible lines, so
// counting rendered lines would restart at 1 whenever a block's opening fence scrolls away.
class CodeLineNumberWidget extends WidgetType {
  constructor(readonly number: number) { super(); }
  eq(other: CodeLineNumberWidget) { return other.number === this.number; }
  toDOM() {
    const span = createSpan();
    span.className = "ibc-live-ln";
    span.textContent = String(this.number);
    span.setAttribute("aria-hidden", "true");
    return span;
  }
  ignoreEvent() { return true; }
}

function buildCopyDecorations(view: EditorView) {
  const ranges: Range<Decoration>[] = [];
  const doc = view.state.doc;
  let open: string | null = null, numbered = false, count = 0;
  for (let n = 1; n <= doc.lines; n += 1) {
    const text = doc.line(n).text;
    if (!open) {
      const m = FENCE_OPEN.exec(text);
      if (!m) continue;
      open = m[1];
      numbered = !/^(?:mermaid|echarts)$/i.test(m[2]);
      count = 0;
      // Mermaid renders as a diagram with its own header.
      if (!/^mermaid$/i.test(m[2])) {
        // No language: Obsidian's own flair is then a second copy button; the header already has ours.
        if (!m[2].trim()) ranges.push(Decoration.line({ class: "ibc-live-plain" }).range(doc.line(n).from));
        ranges.push(Decoration.widget({ widget: new CodeLanguageIconWidget(m[2]), side: 1 }).range(doc.line(n).to));
        ranges.push(Decoration.widget({ widget: new CodeCopyWidget(), side: 1 }).range(doc.line(n).to));
      }
    } else if (new RegExp(`^\\s*${open[0] === "`" ? "`" : "~"}{${open.length},}\\s*$`).test(text)) {
      open = null;
    } else if (numbered) {
      count += 1;
      ranges.push(Decoration.widget({ widget: new CodeLineNumberWidget(count), side: -1 }).range(doc.line(n).from));
    }
  }
  return Decoration.set(ranges, true);
}

const codeCopyButtons = ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  constructor(view: EditorView) { this.decorations = buildCopyDecorations(view); }
  update(update: ViewUpdate) {
    if (update.docChanged) this.decorations = buildCopyDecorations(update.view);
  }
}, { decorations: value => value.decorations });

// Obsidian's own language flair copies the code when clicked; make it a language picker instead.
function installCodeLanguagePicker(plugin: IgnorancePlugin) {
  const flairOf = (event: Event) => event.target instanceof Element ? event.target.closest<HTMLElement>(".cm-editor .code-block-flair") : null;
  plugin.registerDomEvent(document, "mousedown", event => { if (flairOf(event)) event.preventDefault(); }, true);
  plugin.registerDomEvent(document, "mouseover", event => {
    const flair = flairOf(event);
    if (flair && flair.getAttribute("aria-label") !== "更改语言") flair.setAttribute("aria-label", tr("更改语言"));
  }, true);
  plugin.registerDomEvent(document, "click", event => {
    const flair = flairOf(event);
    if (!flair) return;
    const cm = plugin.app.workspace.getLeavesOfType("markdown").map(leaf => leaf.view instanceof MarkdownView ? leaf.view.editor.cm : undefined).find(cm => cm?.dom.contains(flair));
    if (!cm) return;
    event.preventDefault(); event.stopImmediatePropagation();
    let line: Line;
    try { line = cm.state.doc.lineAt(cm.posAtDOM(flair)); } catch { return; }
    if (!FENCE_OPEN.test(line.text)) return;
    openLanguagePicker({
      anchor: flair,
      current: fenceLanguage(line.text),
      onPick: language => {
        const now = cm.state.doc.lineAt(Math.min(line.from, cm.state.doc.length));
        if (!FENCE_OPEN.test(now.text)) return;
        const next = withFenceLanguage(now.text, language);
        if (next === now.text) return;
        holdScrollPosition(flair);
        replaceOffsetsQuietly(cm, now.from, now.to, next);
      }
    });
  }, true);
}

function installQuietTaskToggle(plugin: IgnorancePlugin) {
  const checkbox = (event: Event) => event.target instanceof Element
    ? event.target.closest<HTMLElement>(".cm-scroller input.task-list-item-checkbox") : null;
  plugin.registerDomEvent(document, "mousedown", event => {
    if (checkbox(event)) event.preventDefault();
  }, true);
  plugin.registerDomEvent(document, "click", event => {
    const input = checkbox(event);
    if (!input) return;
    const view = plugin.app.workspace.getLeavesOfType("markdown").map(leaf => leaf.view as MarkdownView)
      .find(view => view.editor?.cm?.dom.contains(input));
    const cm = view?.editor?.cm;
    if (!cm) return;
    let line: Line;
    try { line = cm.state.doc.lineAt(cm.posAtDOM(input)); } catch { return; }
    const marker = /^(\s*(?:[-+*]|\d+[.)])\s+\[)([^\]])\]/.exec(line.text);
    if (!marker) return;
    event.preventDefault(); event.stopImmediatePropagation();
    holdScrollPosition(input);
    const offset = line.from + marker[1].length;
    replaceOffsetsQuietly(cm, offset, offset + 1, marker[2] === " " ? "x" : " ");
  }, true);
}

const writingModeRefresh = StateEffect.define();

function buildWritingFocusDecorations(view: EditorView, enabled: boolean) {
  if (!enabled) return Decoration.none;
  const doc = view.state.doc;
  const cursorLine = doc.lineAt(view.state.selection.main.head).number;
  let paragraphStart = cursorLine;
  let paragraphEnd = cursorLine;
  while (paragraphStart > 1 && doc.line(paragraphStart - 1).text.trim()) paragraphStart -= 1;
  while (paragraphEnd < doc.lines && doc.line(paragraphEnd + 1).text.trim()) paragraphEnd += 1;

  const ranges: Range<Decoration>[] = [];
  let lastLine = 0;
  for (const visible of view.visibleRanges) {
    const first = doc.lineAt(visible.from).number;
    const last = doc.lineAt(visible.to).number;
    for (let number = first; number <= last; number += 1) {
      if (number <= lastLine) continue;
      lastLine = number;
      if (number < paragraphStart || number > paragraphEnd) {
        ranges.push(Decoration.line({ class: "ib-writing-dim" }).range(doc.line(number).from));
      }
    }
  }
  return ranges.length ? Decoration.set(ranges, true) : Decoration.none;
}

function writingModesExtension(plugin: IgnorancePlugin) {
  return ViewPlugin.fromClass(class {
    decorations: DecorationSet;
    frame: number;
    constructor(view: EditorView) {
      this.decorations = buildWritingFocusDecorations(view, Boolean(plugin.state?.writingModes?.focusMode));
      this.frame = 0;
    }

    update(update: ViewUpdate) {
      const modeChanged = update.transactions.some(transaction =>
        transaction.effects.some(effect => effect.is(writingModeRefresh))
      );
      if (update.docChanged || update.selectionSet || update.viewportChanged || modeChanged) {
        this.decorations = buildWritingFocusDecorations(update.view, Boolean(plugin.state?.writingModes?.focusMode));
      }
      // Pointer selection must not move the document under the dragging mouse.
      const pointerSelection = update.transactions.some(transaction => transaction.isUserEvent("select.pointer"));
      const caretOnly = update.state.selection.ranges.length === 1 && update.state.selection.main.empty;
      if (this.frame && (!caretOnly || pointerSelection)) {
        window.cancelAnimationFrame(this.frame);
        this.frame = 0;
      }
      if (plugin.state?.writingModes?.typewriterScroll && caretOnly && !pointerSelection && (update.docChanged || update.selectionSet || modeChanged)) {
        this.centerCursor(update.view);
      }
    }

    centerCursor(view: EditorView) {
      if (this.frame) window.cancelAnimationFrame(this.frame);
      this.frame = window.requestAnimationFrame(() => {
        this.frame = 0;
        if (!view.dom.isConnected || plugin.app.workspace.getActiveViewOfType(MarkdownView)?.editor?.cm !== view
          || view.state.selection.ranges.length !== 1 || !view.state.selection.main.empty
          || !plugin.state?.writingModes?.typewriterScroll) return;
        view.dispatch({ effects: EditorView.scrollIntoView(view.state.selection.main.head, { y: "center", yMargin: 0 }) });
      });
    }

    destroy() {
      if (this.frame) window.cancelAnimationFrame(this.frame);
    }
  }, { decorations: value => value.decorations });
}

function setWritingMode(plugin: IgnorancePlugin, mode: string, value: boolean) {
  plugin.state.writingModes ||= writingModeDefaults();
  plugin.state.writingModes[mode] = Boolean(value);
  plugin.saveStoredState();
  plugin.app.workspace.iterateAllLeaves(leaf => {
    const cm = leaf.view instanceof MarkdownView ? leaf.view.editor.cm : undefined;
    if (cm?.dispatch) cm.dispatch({ effects: writingModeRefresh.of(null) });
  });
  document.querySelectorAll(".ibp-toolbar").forEach(toolbar => toolbar.dispatchEvent(new CustomEvent("ibp-refresh")));
}

function toggleWritingMode(plugin: IgnorancePlugin, mode: string) {
  const current = Boolean(plugin.state.writingModes?.[mode]);
  setWritingMode(plugin, mode, !current);
  const typewriter = mode === "typewriterScroll";
  new Notice(current
    ? (typewriter ? tr("打字机滚动已关闭") : tr("专注模式已关闭"))
    : (typewriter ? tr("打字机滚动已开启") : tr("专注模式已开启")));
}


export {
  installCodeLanguagePicker,
  DENSITIES,
  MIN_COLUMN_WIDTH,
  isTableDelimiter,
  tableOrdinal,
  headerCells,
  tableRows,
  MIN_ROW_HEIGHT,
  TableSizeStyles,
  tableKey,
  rowSelectors,
  TableResizeLayer,
  mermaidHighlighter,
  FENCE_OPEN,
  fencedSource,
  CodeCopyWidget,
  buildCopyDecorations,
  codeCopyButtons,
  installQuietTaskToggle,
  writingModeRefresh,
  buildWritingFocusDecorations,
  writingModesExtension,
  setWritingMode,
  toggleWritingMode,
  writingModeDefaults
};
