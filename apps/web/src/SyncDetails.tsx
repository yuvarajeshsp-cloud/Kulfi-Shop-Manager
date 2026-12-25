import { plainAmount } from "../../../packages/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ask } from "./Ask";
import { db } from "./offline";
import { type useAssigned } from "./Daily";
export function SyncDetails({
  scope,
  state,
}: {
  scope: string;
  state: ReturnType<typeof useAssigned>;
}) {
  const { t } = useTranslation();
  const [error, fail] = useState("");
  return (
    <section>
      <h3>{t("syncDetails")}</h3>
      <p>{t("syncStorageHint")}</p>
      {state.ops.map((op) => {
        const p = op.payload as {
          type: string;
          id: string;
          items?: { product_id: string; reported_qty: number }[];
          cash?: number;
          upi?: number;
        };
        const session = state.data?.sessions.find((s) => s.id === p.id);
        const blocked = op.dependencies.some((id) =>
          state.ops.some((o) => o.id === id),
        );
        return (
          <article className="panel" key={op.id}>
            <strong>{t("syncOp_" + p.type)}</strong>
            <p>
              {session?.business_date || p.id} · {t("syncState_" + op.state)} ·{" "}
              {t("syncVersion")} {op.version}
            </p>
            {blocked && <p>{t("syncBlocked")}</p>}
            {p.items?.map((i) => (
              <div key={i.product_id}>
                {session?.items.find((x) => x.product_id === i.product_id)
                  ?.name || i.product_id}{" "}
                · {i.reported_qty}
              </div>
            ))}
            {p.cash !== undefined && (
              <p>
                {t("cash")} ₹{plainAmount(p.cash)} · {t("upi")} ₹
                {plainAmount(p.upi || 0)}
              </p>
            )}
            {op.state !== "syncing" && (
              <button
                disabled={state.busy}
                onClick={async () => {
                  if (!(await ask(t("syncDiscardWarning"), t("syncDiscard"))))
                    return;
                  try {
                    await db.discard(scope, op.id);
                    fail("");
                    state.retry();
                  } catch {
                    fail("changed");
                  }
                }}
              >
                {t("syncDiscard")}
              </button>
            )}
          </article>
        );
      })}
      {error && <p role="alert">{t(error)}</p>}
    </section>
  );
}
