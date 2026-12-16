/** @jest-environment node */
import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/orders";
import { getDBConnection } from "@/database/database";
import { FIND_ALL_ORDERS_SQL } from "@/database/orders";

jest.mock("@/database/database", () => ({
  getDBConnection: jest.fn(),
}));

const mockQuery = jest.fn();

function mockResponse() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  return res as unknown as NextApiResponse & typeof res;
}

async function call(method: string) {
  const res = mockResponse();
  await handler({ method } as NextApiRequest, res);
  return res;
}

const row = {
  order_id: 21,
  user_name: "John Doe",
  model: "A-Class",
  tags: ["Hatchback", "Mercedes", "Petrol"],
  order_date: new Date("2026-01-15T10:00:00.000Z"),
  status: "Delivered",
  status_date: new Date("2026-02-01T09:30:00.000Z"),
};

beforeEach(() => {
  jest.resetAllMocks();
  (getDBConnection as jest.Mock).mockReturnValue({ query: mockQuery });
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("GET /api/orders", () => {
  it("AC1: returns each order with user, model, tags, dates and status", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [row] });

    const res = await call("GET");

    expect(mockQuery).toHaveBeenCalledWith(FIND_ALL_ORDERS_SQL);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([
      {
        orderId: 21,
        user: "John Doe",
        model: "A-Class",
        tags: ["Hatchback", "Mercedes", "Petrol"],
        orderDate: "2026-01-15T10:00:00.000Z",
        status: "Delivered",
        currentStatusDate: "2026-02-01T09:30:00.000Z",
      },
    ]);
  });

  it("AC1: an order without a current status has null status and status date", async () => {
    mockQuery.mockResolvedValueOnce({ rows: [{ ...row, status: null, status_date: null }] });

    const res = await call("GET");

    expect(res.json).toHaveBeenCalledWith([expect.objectContaining({ status: null, currentStatusDate: null })]);
  });

  it("AC2, AC3: the query picks the latest current status row and sorts by order id", () => {
    expect(FIND_ALL_ORDERS_SQL).toMatch(/WHERE sh\.order_id = o\.order_id AND sh\.current_state\s+ORDER BY sh\.history_id DESC\s+LIMIT 1/);
    expect(FIND_ALL_ORDERS_SQL).toMatch(/ORDER BY o\.order_id$/);
  });

  it("AC6: returns 500 without leaking the error when the query fails", async () => {
    mockQuery.mockRejectedValueOnce(new Error("Database error"));

    const res = await call("GET");

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
  });

  it.each(["POST", "PUT", "DELETE"])("returns 405 with an Allow header for %s", async (method) => {
    const res = await call(method);

    expect(mockQuery).not.toHaveBeenCalled();
    expect(res.setHeader).toHaveBeenCalledWith("Allow", "GET");
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
