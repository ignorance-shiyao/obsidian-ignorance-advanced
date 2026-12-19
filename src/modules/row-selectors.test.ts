import { describe, expect, it } from "vitest";
import { rowSelectors } from "./editor-tools";

interface FakeRow {
  parentElement: FakeSection;
}

interface FakeSection {
  tagName: string;
  children: FakeRow[];
}

function fakeTable(sections: Array<{ tag: string; count: number }>) {
  const rows: FakeRow[] = [];
  let childrenReads = 0;
  for (const { tag, count } of sections) {
    const list: FakeRow[] = [];
    const section = {
      tagName: tag,
      get children() {
        childrenReads += 1;
        return list;
      }
    } as FakeSection;
    for (let i = 0; i < count; i += 1) {
      const row: FakeRow = { parentElement: section };
      list.push(row);
      rows.push(row);
    }
  }
  const table = {
    querySelectorAll: () => rows
  } as unknown as HTMLElement;
  return { table, getChildrenReads: () => childrenReads };
}

describe("rowSelectors", () => {
  it("为 thead、tbody 与直接子 tr 生成正确的 nth-child 选择器", () => {
    const { table } = fakeTable([
      { tag: "THEAD", count: 1 },
      { tag: "TBODY", count: 2 },
      { tag: "TABLE", count: 1 }
    ]);
    expect(rowSelectors(table)).toEqual([
      "thead > tr:nth-child(1)",
      "tbody > tr:nth-child(1)",
      "tbody > tr:nth-child(2)",
      "tr:nth-child(1)"
    ]);
  });

  it("大表格按线性复杂度计算，不逐行遍历 parent.children", () => {
    const { table, getChildrenReads } = fakeTable([
      { tag: "THEAD", count: 1 },
      { tag: "TBODY", count: 2000 }
    ]);
    const selectors = rowSelectors(table);
    expect(selectors).toHaveLength(2001);
    expect(selectors[0]).toBe("thead > tr:nth-child(1)");
    expect(selectors[2000]).toBe("tbody > tr:nth-child(2000)");
    expect(getChildrenReads()).toBe(0);
  });
});
