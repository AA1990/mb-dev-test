/** @jest-environment node */
import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/orders/[id]/cancel";
import { getDBConnection } from "@/database/database";

jest.mock("@/database/database", () => ({ getDBConnection: jest.fn() }));

const CHANGE_DATE = new Date("2026-12-16T10:30:00.000Z");

// Answers the transaction's statements: the order exists and has the given current status.
function fakeClient(current: string) {
  const query = jest.fn(async (sql: string) => {
    if (sql.includes("FOR UPDATE")) return { rowCount: 1, rows: [] };
    if (sql.includes("LIMIT 1")) return { rows: [{ state_name: current }] };
    if (sql.startsWith("INSERT")) return { rows: [{ change_date: CHANGE_DATE }] };
    return { rows: [] };
  });
  const client = { query, release: jest.fn() };
  (getDBConnection as jest.Mock).mockReturnValue({ connect: jest.fn().mockResolvedValue(client) });
  return client;
}

async function post(id: string, method = "POST") {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  await handler({ method, query: { id } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
  return res;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/orders/{id}/cancel", () => {
  it("A12: cancels a Pending order", async () => {
    const client = fakeClient("Pending");

    const res = await post("16");

    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO state_history"), [16, "Cancelled"]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({ orderId: 16, status: "Cancelled", currentStatusDate: "2026-12-16T10:30:00.000Z" });
  });

  it.each(["Shipped", "Delivered", "Cancelled"])("A12: a %s order cannot be cancelled: 409", async (current) => {
    const client = fakeClient(current);

    const res = await post("11");

    expect(res.status).toHaveBeenCalledWith(409);
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
  });

  it("AC17: an invalid id: 400", async () => {
    const res = await post("abc");

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getDBConnection).not.toHaveBeenCalled();
  });

  it("returns 405 with an Allow header for GET", async () => {
    const res = await post("16", "GET");

    expect(res.setHeader).toHaveBeenCalledWith("Allow", "POST");
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
