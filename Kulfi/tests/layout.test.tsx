import { test, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Grid } from "../apps/web/src/Workspace";
import { Facts } from "../apps/web/src/Records";
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (k: string) => k }),
}));
vi.mock("../apps/web/src/access", () => ({ api: vi.fn() }));
const list = (n: number) =>
  renderToStaticMarkup(
    <Grid
      name="daily"
      headers={["Staff", "Sold"]}
      rows={Array.from({ length: n }, (_, i) => ({
        id: String(i),
        to: "daily/" + i,
        cells: ["Name " + i, i],
      }))}
    />,
  );
test("aligned links and columns without a row toolbar", () => {
  const html = list(4);
  expect(html).toContain('href="#owner/daily/0"');
  expect(html).toContain('data-label="Sold" class="">0');
  expect(html).not.toContain("checkbox");
  expect(html.split("<tbody>")[1]).not.toContain("<button");
  expect(html).not.toContain("kulfiPages");
});
test("larger lists have search and page controls", () => {
  const html = list(45);
  expect(html).toContain('type="search"');
  expect(html).toContain("kulfiPages");
  expect(html.match(/class="recordLink"/g)).toHaveLength(20);
});
test("record fields have visible labels and values", () => {
  const html = renderToStaticMarkup(
    <Facts
      items={[
        ["Issued", 64],
        ["Sold", 55],
      ]}
    />,
  );
  expect(html).toContain("<dt>Issued</dt><dd>64</dd>");
  expect(html).toContain("<dt>Sold</dt><dd>55</dd>");
});
