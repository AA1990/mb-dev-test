/** @jest-environment node */
import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/reports/orders";
import { getDBConnection } from "@/database/database";
import { ORDERS_REPORT_SQL } from "@/domain/report";

jest.mock("@/database/database", () => ({ getDBConnection: jest.fn() }));

const mockQuery = jest.fn();

async function get(method = "GET") {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  await handler({ method } as NextApiRequest, res as unknown as NextApiResponse);
  return res;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.useFakeTimers({ now: new Date("2026-12-16T10:00:00Z"), doNotFake: ["nextTick", "setImmediate"] });
  jest.spyOn(console, "error").mockImplementation(() => {});
  (getDBConnection as jest.Mock).mockReturnValue({ query: mockQuery });
});

afterEach(() => jest.useRealTimers());

describe("GET /api/reports/orders", () => {
  it("AC19, AC20: returns the window and one row per product, month and status", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [
        { product_id: 12, model: "GLA", order_year: 2026, order_month: 12, status: "Delivered", orders: 1 },
        { product_id: 12, model: "GLA", order_year: 2026, order_month: 12, status: "Pending", orders: 1 },
      ],
    });

    const res = await get();

    expect(mockQuery).toHaveBeenCalledWith(ORDERS_REPORT_SQL, ["2026-01-01", "2027-01-01"]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      from: "2026-01-01",
      to: "2027-01-01",
      rows: [
        { productId: 12, model: "GLA", year: 2026, month: 12, status: "Delivered", orders: 1 },
        { productId: 12, model: "GLA", year: 2026, month: 12, status: "Pending", orders: 1 },
      ],
    });
  });

  it("returns 500 without details when the query fails", async () => {
    mockQuery.mockRejectedValueOnce(new Error("Database error"));

    const res = await get();

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
  });

  it("returns 405 with an Allow header for POST", async () => {
    const res = await get("POST");

    expect(res.setHeader).toHaveBeenCalledWith("Allow", "GET");
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
