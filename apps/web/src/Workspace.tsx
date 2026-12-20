import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { api } from "./access";
import "./workspace.css";
type Row = {
  id: string;
  to?: string;
  cells: (string | number)[];
  tone?: string;
  extra?: string;
  meter?: number; // 0..1, drawn under the first cell
  keys?: (string | number)[]; // sort values when a cell shows friendly text
  icon?: ReactNode; // drawn before the first cell
};
function compare(a: string | number, b: string | number) {
  const num = (s: string | number) => Number(String(s).replace(/[₹,\s]/g, ""));
  if (
    String(a).trim() &&
    String(b).trim() &&
    Number.isFinite(num(a)) &&
    Number.isFinite(num(b))
  )
    return num(a) - num(b);
  return String(a).localeCompare(String(b), undefined, {
    numeric: true,
    sensitivity: "base",
  });
}
export async function pages<T extends { more: boolean }>(
  route: string,
  body: Record<string, unknown>,
  alive: () => boolean,
  key = "rows",
) {
  type Batch = T & Record<string, { id: string }[]>;
  const rows: { id: string }[] = [];
  let result: Batch;
  do {
    result = await api<Batch>(route, {
      ...body,
      offset: rows.length,
      ...(["daily", "financeList", "purchases", "movements"].includes(route)
        ? { limit: 200 }
        : {}),
    });
    rows.push(...result[key]);
  } while (alive() && result.more && result[key].length);
  return {
    ...result,
    [key]: Array.from(new Map(rows.map((x) => [x.id, x])).values()),
    more: false,
  };
}
export function Grid({
  name,
  headers,
  rows,
  status = -1,
  numeric = [],
  className = "",
}: {
  name: string;
  headers: string[];
  rows: Row[];
  status?: number;
  numeric?: number[];
  className?: string;
}) {
  const { t } = useTranslation();
  const [search, find] = useState(""),
    [offset, page] = useState(0),
    [order, sort] = useState({ index: -1, dir: 1 });
  const query = search.trim().toLowerCase();
  const filtered = rows.filter(
    (r) =>
      !query || [...r.cells, r.extra].join(" ").toLowerCase().includes(query),
  );
  if (order.index >= 0)
    filtered.sort(
      (a, b) =>
        order.dir *
        compare(
          (a.keys ?? a.cells)[order.index],
          (b.keys ?? b.cells)[order.index],
        ),
    );
  const count = filtered.length,
    start = Math.min(offset, Math.max(0, Math.floor((count - 1) / 20) * 20));
  const searchable =
    !["products", "inventory"].includes(name) && (rows.length > 10 || search);
  return (
    <div className="kulfiList">
      {searchable && (
        <input
          className="field"
          type="search"
          aria-label={t("search")}
          placeholder={t("search")}
          value={search}
          onChange={(e) => {
            find(e.target.value);
            page(0);
          }}
        />
      )}
      <div className="kulfiScroll">
        <table>
          <thead>
            <tr>
              {headers.map((h, i) => (
                <th
                  key={i}
                  className={numeric.includes(i) ? "amountCell" : ""}
                  aria-sort={
                    order.index !== i
                      ? "none"
                      : order.dir === 1
                        ? "ascending"
                        : "descending"
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      sort({
                        index: i,
                        dir: order.index === i ? -order.dir : 1,
                      });
                      page(0);
                    }}
                  >
                    {h}
                    {order.index === i ? (order.dir === 1 ? " ↑" : " ↓") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(start, start + 20).map((r) => (
              <tr
                key={r.id}
                className={"wsRow " + className}
                data-link={!!r.to}
                onClick={(e) => {
                  if (
                    r.to &&
                    !(e.target as Element).closest("a") &&
                    !window.getSelection()?.toString()
                  )
                    location.hash = "owner/" + r.to;
                }}
              >
                {r.cells.map((cell, i) => (
                  <td
                    key={i}
                    data-label={headers[i]}
                    className={numeric.includes(i) ? "amountCell" : ""}
                  >
                    {i === 0 && r.to ? (
                      <>
                        <a href={"#owner/" + r.to} className="recordLink">
                          {r.icon ? (
                            <span className="glyphLabel">
                              {r.icon}
                              {cell || "—"}
                            </span>
                          ) : (
                            cell || "—"
                          )}
                        </a>
                        {r.meter !== undefined && (
                          <span className="rowMeter" aria-hidden>
                            <i
                              style={{
                                width: Math.min(100, r.meter * 100) + "%",
                              }}
                            />
                          </span>
                        )}
                      </>
                    ) : i === status ? (
                      <span className={"recordState " + r.tone}>{cell}</span>
                    ) : (
                      cell
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!count && <p>{t(rows.length ? "noMatch" : "empty")}</p>}
      {count > 20 && (
        <div className="kulfiPages">
          <small>
            {start + 1}–{Math.min(count, start + 20)} / {count}
          </small>
          <button
            type="button"
            aria-label={t("back")}
            disabled={!start}
            onClick={() => page(start - 20)}
          >
            <ChevronLeft size={17} />
          </button>
          <button
            type="button"
            aria-label={t("nextPage")}
            disabled={start + 20 >= count}
            onClick={() => page(start + 20)}
          >
            <ChevronRight size={17} />
          </button>
        </div>
      )}
    </div>
  );
}
