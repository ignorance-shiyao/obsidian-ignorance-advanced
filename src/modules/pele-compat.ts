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
