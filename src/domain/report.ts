// Orders per product, month and status over the last 12 months (task 4).

export interface ReportWindow {
  // First day included, YYYY-MM-DD.
  from: string;
  // First day excluded, YYYY-MM-DD.
  to: string;
}

export interface ReportRow {
  productId: number;
  model: string;
  year: number;
  month: number;
  status: string | null;
  orders: number;
}

export interface OrdersReport extends ReportWindow {
  rows: ReportRow[];
}

// The current calendar month and the 11 before it, in UTC like the stored dates (SPEC A7, F6).
// `now` is a parameter so the window is testable for any date.
export function reportWindow(now: Date): ReportWindow {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  return {
    from: isoDate(new Date(Date.UTC(year, month - 11, 1))),
    to: isoDate(new Date(Date.UTC(year, month + 1, 1))),
  };
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// A product is a product_id, shown with its model, since models repeat (A5). The status is each
// order's current one, the latest current row as everywhere else (A1, A6). Empty groups are omitted.
// The aliases are not `year` and `month`: in GROUP BY, products.year would win over an alias named `year`.
export const ORDERS_REPORT_SQL = `
  WITH current_status AS (
    SELECT DISTINCT ON (sh.order_id) sh.order_id, s.state_name
    FROM state_history sh
    JOIN states s ON s.state_id = sh.state_id
    WHERE sh.current_state
    ORDER BY sh.order_id, sh.history_id DESC
  )
  SELECT p.product_id,
         p.model,
         EXTRACT(YEAR FROM o.order_date)::int AS order_year,
         EXTRACT(MONTH FROM o.order_date)::int AS order_month,
         cs.state_name AS status,
         COUNT(*)::int AS orders
  FROM orders o
  JOIN products p ON p.product_id = o.product_id
  LEFT JOIN current_status cs ON cs.order_id = o.order_id
  WHERE o.order_date >= $1::date AND o.order_date < $2::date
  GROUP BY p.product_id, p.model, order_year, order_month, cs.state_name
  ORDER BY p.product_id, order_year, order_month, cs.state_name`;

// One line per product and month, with a column per status: easier to read than one row per status.
export interface ReportLine {
  productId: number;
  model: string;
  year: number;
  month: number;
  byStatus: Partial<Record<string, number>>;
  total: number;
}

export function pivotReport(rows: readonly ReportRow[]): ReportLine[] {
  const lines = new Map<string, ReportLine>();
  for (const row of rows) {
    const key = `${row.productId}-${row.year}-${row.month}`;
    let line = lines.get(key);
    if (line === undefined) {
      line = { productId: row.productId, model: row.model, year: row.year, month: row.month, byStatus: {}, total: 0 };
      lines.set(key, line);
    }
    const status = row.status ?? "Unknown";
    line.byStatus[status] = (line.byStatus[status] ?? 0) + row.orders;
    line.total += row.orders;
  }
  // Rows arrive sorted by product, year and month, and Map keeps insertion order.
  return [...lines.values()];
}
