import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Pager, pageFrom, slice } from "../../components/admin/Pager";

describe("paging", () => {
  it("reads the page number, defaulting to 1", () => {
    expect(pageFrom(undefined)).toBe(1);
    expect(pageFrom("3")).toBe(3);
    expect(pageFrom("-2")).toBe(1);
    expect(pageFrom("abc")).toBe(1);
    expect(pageFrom(["2", "5"])).toBe(2);
  });

  it("works out skip and take, keeping a page past the end on the last page", () => {
    expect(slice(1, 120, 50)).toEqual({ page: 1, pages: 3, skip: 0, take: 50 });
    expect(slice(3, 120, 50)).toEqual({ page: 3, pages: 3, skip: 100, take: 50 });
    expect(slice(9, 120, 50)).toEqual({ page: 3, pages: 3, skip: 100, take: 50 });
    expect(slice(1, 0, 50)).toEqual({ page: 1, pages: 1, skip: 0, take: 50 });
  });
});

describe("Pager", () => {
  const html = (props: Partial<Parameters<typeof Pager>[0]> = {}) => {
    const element = Pager({ path: "/admin/gifts", params: { outreach: "abc", error: "x" }, page: 2, total: 120, size: 50, ...props });
    return element ? renderToStaticMarkup(element) : "";
  };

  it("shows nothing when everything fits on one page", () => {
    expect(html({ total: 50, page: 1 })).toBe("");
  });

  it("links to the pages either side, keeping filters but not one-off notices", () => {
    const out = html();
    expect(out).toContain('href="/admin/gifts?outreach=abc"');
    expect(out).toContain('href="/admin/gifts?outreach=abc&amp;page=3"');
    expect(out).not.toContain("error=");
    expect(out).toContain("Page 2 of 3 · 51–100 of 120");
  });

  it("pages a second table by its own name and jumps to it", () => {
    const out = html({ param: "spage", anchor: "standing", page: 1, params: { page: "2" } });
    expect(out).toContain('href="/admin/gifts?page=2&amp;spage=2#standing"');
  });
});
