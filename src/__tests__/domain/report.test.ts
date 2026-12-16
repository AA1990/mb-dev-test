import { ORDERS_REPORT_SQL, pivotReport, reportWindow } from "@/domain/report";

describe("reportWindow", () => {
  it.each([
    ["2026-12-16T10:00:00Z", "2026-01-01", "2027-01-01"],
    ["2026-01-31T23:59:59Z", "2025-02-01", "2026-02-01"],
    ["2026-03-01T00:00:00Z", "2025-04-01", "2026-04-01"],
    ["2024-02-29T12:00:00Z", "2023-03-01", "2024-03-01"],
  ])("AC19, A7: on %s the window is the 12 calendar months from %s to before %s", (now, from, to) => {
    expect(reportWindow(new Date(now))).toEqual({ from, to });
  });
});

describe("ORDERS_REPORT_SQL", () => {
  it("AC19, A5: groups by product id, year, month and status", () => {
    expect(ORDERS_REPORT_SQL).toMatch(/GROUP BY p\.product_id, p\.model, order_year, order_month, cs\.state_name/);
  });

  it("AC19: keeps only orders inside the window, end excluded", () => {
    expect(ORDERS_REPORT_SQL).toContain("o.order_date >= $1::date AND o.order_date < $2::date");
  });

  it("A1, A6: uses each order's latest current status", () => {
    expect(ORDERS_REPORT_SQL).toMatch(/DISTINCT ON \(sh\.order_id\)[\s\S]*WHERE sh\.current_state\s+ORDER BY sh\.order_id, sh\.history_id DESC/);
  });

  it("AC21: sorts by product, year, month and status", () => {
    expect(ORDERS_REPORT_SQL).toMatch(/ORDER BY p\.product_id, order_year, order_month, cs\.state_name$/);
  });
});

describe("pivotReport", () => {
  it("AC31: one line per product and month, with a count per status and a total", () => {
    const row = { productId: 12, model: "GLA", year: 2026 };
    expect(
      pivotReport([
        { ...row, month: 11, status: "Pending", orders: 1 },
        { ...row, month: 12, status: "Delivered", orders: 2 },
        { ...row, month: 12, status: "Pending", orders: 1 },
        { productId: 13, model: "GLB", year: 2026, month: 12, status: null, orders: 1 },
      ])
    ).toEqual([
      { ...row, month: 11, byStatus: { Pending: 1 }, total: 1 },
      { ...row, month: 12, byStatus: { Delivered: 2, Pending: 1 }, total: 3 },
      { productId: 13, model: "GLB", year: 2026, month: 12, byStatus: { Unknown: 1 }, total: 1 },
    ]);
  });
});
