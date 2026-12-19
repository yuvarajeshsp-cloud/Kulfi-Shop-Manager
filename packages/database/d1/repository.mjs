// Server only. Pass identities from a trusted session, never from the request body.
const reports = new Set([
  "v_stock_balance",
  "v_daily_sales",
  "v_cash_reconciliation",
  "v_restock",
  "v_profit_loss",
  "v_staff_performance",
]);
export function scopedReads(db, { franchiseId, userId }) {
  if (!franchiseId || !userId) throw Error("No principal");
  const select = (sql, ...values) =>
    db.prepare(sql).bind(franchiseId, userId, ...values);
  const principal =
    " JOIN users u ON u.franchise_id=t.franchise_id JOIN franchises f ON f.id=t.franchise_id WHERE t.franchise_id=? AND u.id=? AND u.status='active' AND f.status='active' ";
  return {
    report(name, offset = 0) {
      if (!reports.has(name) || !Number.isSafeInteger(offset) || offset < 0)
        throw Error("Invalid report");
      return select(
        "SELECT t.* FROM " +
          name +
          " t" +
          principal +
          "AND u.role='owner' ORDER BY 1,2,3 LIMIT 100 OFFSET ?",
        offset,
      ).all();
    },
    assigned(sessionId) {
      return select(
        "SELECT a.product_id,p.name,a.issued_qty,a.selling_paise,t.status FROM daily_sessions t JOIN staff_profiles s ON s.franchise_id=t.franchise_id AND s.id=t.staff_id JOIN stock_allocations a ON a.franchise_id=t.franchise_id AND a.session_id=t.id JOIN products p ON p.franchise_id=t.franchise_id AND p.id=a.product_id" +
          principal +
          "AND t.id=? AND u.role='staff' AND s.user_id=u.id",
        sessionId,
      ).all();
    },
  };
}
