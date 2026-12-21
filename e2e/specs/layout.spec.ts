import { expect, test } from "../support/fixtures";

test.use({ viewport: { width: 1024, height: 768 } });

test.describe("G4: every page works at 1024px wide", () => {
  for (const path of ["/", "/pipeline", "/deals", "/contacts", "/organizations", "/organizations/1", "/contacts/1", "/deals/1"]) {
    test(path, async ({ page, visit }) => {
      await visit(path);
      const layout = await page.evaluate(() => {
        const box = (el: Element | null) => el?.getBoundingClientRect();
        const sidebar = box(document.querySelector("aside"));
        const main = box(document.querySelector("main"));
        // Panels and headers must not run into each other.
        const panels = [...document.querySelectorAll("main .panel, main header")].map((el) => el.getBoundingClientRect());
        let overlaps = 0;
        for (let i = 0; i < panels.length; i++)
          for (let j = i + 1; j < panels.length; j++) {
            const a = panels[i]!;
            const b = panels[j]!;
            const nested = (a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom) || (b.left <= a.left && b.right >= a.right && b.top <= a.top && b.bottom >= a.bottom);
            if (!nested && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) overlaps++;
          }
        // Text that is cut off inside a button or heading.
        const clipped = [...document.querySelectorAll("main h1, main h2, main button")].filter((el) => el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).textOverflow !== "ellipsis").map((el) => el.textContent);
        return {
          pageWidth: document.documentElement.scrollWidth,
          viewport: window.innerWidth,
          sidebarRight: sidebar?.right ?? 0,
          mainLeft: main?.left ?? 0,
          overlaps,
          clipped,
        };
      });
      expect(layout.pageWidth, "no sideways scrolling").toBeLessThanOrEqual(layout.viewport);
      expect(layout.mainLeft).toBeGreaterThanOrEqual(layout.sidebarRight);
      expect(layout.overlaps, "panels overlapping").toBe(0);
      expect(layout.clipped, "clipped text").toEqual([]);
    });
  }
});
