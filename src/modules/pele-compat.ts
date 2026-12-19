/* Obsidian 1.13 draws diagrams with Pele: the SVG carries `max-width: 100%; height: auto` inline, which shrinks
   it below its viewBox while the card fits the viewBox, and the container carries `node-insert-event`, which
   makes Obsidian render it again wherever it is inserted. */

/** Pin the SVG box to its viewBox in px; returns false when there is no viewBox to pin to. */
export function pinToViewBox(svg: SVGSVGElement) {
  const box = svg.viewBox?.baseVal;
  if (!box?.width || !box?.height) return false;
  svg.style.setProperty("width", `${Math.ceil(box.width)}px`, "important");
  svg.style.setProperty("height", `${Math.ceil(box.height)}px`, "important");
  // Pele's inline max-width outranks the .ibm-unclamp rule.
  svg.setCssStyles({ maxWidth: "none" });
  svg.classList.add("ibm-unclamp");
  return true;
}

/** Pele writes `max-width: 100%` back when it lays the diagram out again; lift it while the card owns the SVG. */
export function keepUnclamped(svg: SVGSVGElement, Observer: typeof MutationObserver = MutationObserver) {
  const observer = new Observer(() => {
    if (svg.classList.contains("ibm-unclamp") && svg.style.maxWidth !== "none") svg.setCssStyles({ maxWidth: "none" });
  });
  observer.observe(svg, { attributes: true, attributeFilter: ["style"] });
  return observer;
}

/** A page clone already carries the drawing: stop Obsidian rendering it again (which resets its classes) and
    drop the inline `position: relative` that would beat the page placement. */
export function detachFromHostRender(clone: HTMLElement) {
  for (const node of [clone, ...clone.querySelectorAll<HTMLElement>(".node-insert-event")]) node.classList.remove("node-insert-event");
  clone.style.removeProperty("position");
}

/** In isolated paging staging, Pele keeps a ResizeObserver on the original `.mermaid` element; wrapping it
    in a card changes its content width and first child, which makes width-adaptive diagrams (wardley,
    timeline, xychart, kanban) call `replaceChildren(newSvg)` and wipe the card frame. Replacing the staged
    element with a detached clone disconnects the original node so Pele's observer immediately becomes a no-op. */
export function freezeStagedDiagram(container: HTMLElement): HTMLElement {
  if (container.dataset?.ibPeleFrozen) return container;
  const clone = container.cloneNode(true) as HTMLElement;
  detachFromHostRender(clone);
  if (clone.dataset) clone.dataset.ibPeleFrozen = "1";
  container.replaceWith(clone);
  return clone;
}

/** What paging does with one diagram while it waits for every fit. Pele can draw some diagrams (kanban, treemap,
    wardley, event modeling) a second time after they were enhanced; in the isolated staging no observer sees it,
    so the old state holds a detached SVG that never fits and paging would wait on it forever. Diagrams that
    lay out to their width (timeline) are drawn again by every enhancement, so only one re-enhance is tried. */
export function settleStep(diagram: {
  enhancing?: boolean;
  state?: { svg: { isConnected: boolean }; fitted?: boolean; disposed?: boolean };
  queued?: boolean;
  freshSvg?: boolean;
  reenhanced?: number;
}): "wait" | "done" | "reenhance" | "drop" {
  if (diagram.enhancing) return "wait";
  const state = diagram.state;
  if (!state || state.disposed) return "done";
  if (!state.svg.isConnected) return diagram.freshSvg && !diagram.reenhanced ? "reenhance" : "drop";
  return !state.fitted || diagram.queued ? "wait" : "done";
}
