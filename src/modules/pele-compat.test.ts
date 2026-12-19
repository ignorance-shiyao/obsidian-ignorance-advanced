import { describe, expect, it } from "vitest";
import { detachFromHostRender, freezeStagedDiagram, keepUnclamped, pinToViewBox, settleStep } from "./pele-compat";

// Obsidian 1.13 draws diagrams with Pele: `max-width: 100%; height: auto` inline on the SVG, and
// `node-insert-event` on the container, which makes Obsidian render it again wherever it is inserted.
class FakeElement {
  readonly viewBox: { baseVal: { width: number; height: number } };
  readonly children: FakeElement[] = [];
  private readonly classes: Set<string>;
  private readonly values = new Map<string, string>();
  private readonly priorities = new Map<string, string>();
  readonly classList = {
    add: (name: string) => { this.classes.add(name); },
    remove: (name: string) => { this.classes.delete(name); },
    contains: (name: string) => this.classes.has(name)
  };
  readonly style = {
    get: (name: string) => this.values.get(name) ?? "",
    priority: (name: string) => this.priorities.get(name) ?? "",
    setProperty: (name: string, value: string, priority = "") => { this.values.set(name, value); this.priorities.set(name, priority); },
    removeProperty: (name: string) => { this.values.delete(name); this.priorities.delete(name); },
    maxWidth: ""
  };

  constructor(classes: string[] = [], style: Record<string, string> = {}, viewBox = { width: 2462, height: 358 }) {
    this.classes = new Set(classes);
    this.viewBox = { baseVal: viewBox };
    for (const [name, value] of Object.entries(style)) this.style.setProperty(name, value);
    Object.defineProperty(this.style, "maxWidth", { get: () => this.style.get("max-width") });
  }

  setCssStyles(styles: { maxWidth?: string }) {
    if (styles.maxWidth !== undefined) this.style.setProperty("max-width", styles.maxWidth);
  }

  querySelectorAll(selector: string) {
    return this.children.filter(child => child.classList.contains(selector.replace(/^\./, "")));
  }
}

const asSvg = (element: FakeElement) => element as unknown as SVGSVGElement;

// Captures the callback so a test can deliver a style mutation by hand.
function observerSpy() {
  const spy = { notify: () => {} };
  class FakeObserver {
    constructor(callback: () => void) { spy.notify = callback; }
    observe() {}
    disconnect() {}
  }
  return { spy, Observer: FakeObserver as unknown as typeof MutationObserver };
}

describe("Pele 渲染的图表", () => {
  it("SVG 按 viewBox 固定像素尺寸，不被 max-width: 100% 压缩", () => {
    const svg = new FakeElement([], { "max-width": "100%", height: "auto" });
    expect(pinToViewBox(asSvg(svg))).toBe(true);
    expect(svg.style.get("width")).toBe("2462px");
    expect(svg.style.get("height")).toBe("358px");
    expect(svg.style.priority("width")).toBe("important");
    expect(svg.style.maxWidth).toBe("none");
    expect(svg.classList.contains("ibm-unclamp")).toBe(true);
  });

  it("没有 viewBox 时不动 SVG", () => {
    const svg = new FakeElement([], { "max-width": "100%" }, { width: 0, height: 0 });
    expect(pinToViewBox(asSvg(svg))).toBe(false);
    expect(svg.style.maxWidth).toBe("100%");
    expect(svg.classList.contains("ibm-unclamp")).toBe(false);
  });

  it("宿主重新写回 max-width: 100% 后，尺寸限制再次解除", () => {
    const svg = new FakeElement(["ibm-unclamp"], { "max-width": "none" });
    const { spy, Observer } = observerSpy();
    keepUnclamped(asSvg(svg), Observer);
    svg.setCssStyles({ maxWidth: "100%" });
    spy.notify();
    expect(svg.style.maxWidth).toBe("none");
  });

  it("卡片拆除后（没有 ibm-unclamp）不再改写宿主样式", () => {
    const svg = new FakeElement([], { "max-width": "100%" });
    const { spy, Observer } = observerSpy();
    keepUnclamped(asSvg(svg), Observer);
    spy.notify();
    expect(svg.style.maxWidth).toBe("100%");
  });

  it("分页复制品不会被 Obsidian 重新渲染，也不保留行内 position", () => {
    const inner = new FakeElement(["mermaid", "node-insert-event"]);
    const clone = new FakeElement(["mermaid", "node-insert-event", "ibp-placed"], { position: "relative", top: "201px" });
    clone.children.push(inner);
    detachFromHostRender(clone as unknown as HTMLElement);
    expect(clone.classList.contains("node-insert-event")).toBe(false);
    expect(inner.classList.contains("node-insert-event")).toBe(false);
    expect(clone.classList.contains("ibp-placed")).toBe(true);
    expect(clone.style.get("position")).toBe("");
    expect(clone.style.get("top")).toBe("201px");
  });
});

describe("分页等待图表适配", () => {
  const svg = (connected: boolean) => ({ isConnected: connected });
  it("还在增强或适配中的图表继续等待", () => {
    expect(settleStep({ enhancing: true })).toBe("wait");
    expect(settleStep({ state: { svg: svg(true), fitted: false } })).toBe("wait");
    expect(settleStep({ state: { svg: svg(true), fitted: true }, queued: true })).toBe("wait");
  });
  it("已适配、已拆除或没有状态的图表不再等待", () => {
    expect(settleStep({ state: { svg: svg(true), fitted: true } })).toBe("done");
    expect(settleStep({ state: { svg: svg(true), fitted: false, disposed: true } })).toBe("done");
    expect(settleStep({})).toBe("done");
  });
  it("Obsidian 在隔离排版区重绘后，换上新 SVG 的图表重新增强，而不是永远等待", () => {
    expect(settleStep({ state: { svg: svg(false), fitted: false }, freshSvg: true })).toBe("reenhance");
    expect(settleStep({ state: { svg: svg(false), fitted: false }, freshSvg: false })).toBe("drop");
  });
  it("随宽度重绘的图表（如时间线）再次被重绘时不再增强，分页不会无限循环", () => {
    expect(settleStep({ state: { svg: svg(false), fitted: false }, freshSvg: true, reenhanced: 1 })).toBe("drop");
  });

  it("隔离排版区内的图表在增强前克隆替换原节点，脱离 Pele 的 ResizeObserver 且幂等", () => {
    let connected = true;
    let replacedWith: FakeElement | null = null;
    const makeNode = (classes: string[], style: Record<string, string> = {}) => {
      const el = new FakeElement(classes, style) as FakeElement & {
        dataset: Record<string, string>;
        isConnected: boolean;
        cloneNode: (deep?: boolean) => FakeElement;
        replaceWith: (next: FakeElement) => void;
      };
      el.dataset = {};
      Object.defineProperty(el, "isConnected", { get: () => connected });
      el.cloneNode = () => {
        const copy = makeNode([...classes], { position: el.style.get("position") });
        copy.children.push(...el.children.map(child => makeNode(child.classList.contains("node-insert-event") ? ["node-insert-event"] : [])));
        return copy;
      };
      el.replaceWith = (next: FakeElement) => {
        connected = false;
        replacedWith = next;
      };
      return el;
    };

    const original = makeNode(["mermaid", "node-insert-event"], { position: "relative" });
    original.children.push(makeNode(["node-insert-event"]));

    const frozen = freezeStagedDiagram(original as unknown as HTMLElement) as unknown as FakeElement & { dataset: Record<string, string> };
    expect(frozen).not.toBe(original);
    expect(replacedWith).toBe(frozen);
    expect(original.isConnected).toBe(false);
    expect(frozen.classList.contains("node-insert-event")).toBe(false);
    expect(frozen.children[0].classList.contains("node-insert-event")).toBe(false);
    expect(frozen.style.get("position")).toBe("");
    expect(frozen.dataset.ibPeleFrozen).toBe("1");

    // 再次调用应直接返回原节点，不再重复替换
    expect(freezeStagedDiagram(frozen as unknown as HTMLElement)).toBe(frozen);
  });
});
