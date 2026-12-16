/** @jest-environment node */
import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/orders/[id]/next-status";
import { getDBConnection } from "@/database/database";

jest.mock("@/database/database", () => ({
  getDBConnection: jest.fn(),
}));

const CHANGE_DATE = new Date("2026-12-16T10:30:00.000Z");

// A fake client that answers each statement of the transaction by its SQL and records the order.
function fakeClient({ exists = true, current = "Pending" as string | null, failOn = "" } = {}) {
  const statements: string[] = [];
  const query = jest.fn(async (sql: string) => {
    const statement = sql.trim().split(/\s+/).slice(0, 2).join(" ");
    statements.push(statement);
    if (failOn !== "" && sql.includes(failOn)) throw new Error("Database error");
    if (sql.includes("FOR UPDATE")) return { rowCount: exists ? 1 : 0, rows: [] };
    if (sql.includes("current_state\n") || sql.includes("LIMIT 1")) {
      return { rows: current === null ? [] : [{ state_name: current }] };
    }
    if (sql.startsWith("INSERT")) return { rows: [{ change_date: CHANGE_DATE }] };
    return { rows: [], rowCount: 0 };
  });
  const client = { query, release: jest.fn() };
  (getDBConnection as jest.Mock).mockReturnValue({ connect: jest.fn().mockResolvedValue(client) });
  return { client, statements };
}

function mockResponse() {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  return res as unknown as NextApiResponse & typeof res;
}

async function post(id: string, method = "POST") {
  const res = mockResponse();
  await handler({ method, query: { id } } as unknown as NextApiRequest, res);
  return res;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("POST /api/orders/{id}/next-status", () => {
  it.each([
    ["Pending", "Shipped"],
    ["Shipped", "Delivered"],
  ])("AC14: moves a %s order to %s", async (current, next) => {
    fakeClient({ current });

    const res = await post("16");

    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith({
      orderId: 16,
      status: next,
      currentStatusDate: "2026-12-16T10:30:00.000Z",
    });
  });

  it("AC15: locks the order, replaces the current row and commits, in one transaction", async () => {
    const { client, statements } = fakeClient();

    await post("16");

    expect(statements).toEqual(["BEGIN", "SELECT order_id", "SELECT s.state_name", "UPDATE state_history", "INSERT INTO", "COMMIT"]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("FOR UPDATE"), [16]);
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO state_history"), [16, "Shipped"]);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it.each(["Delivered", "Cancelled"])("AC16: a %s order has no next status: 409, nothing written", async (current) => {
    const { client, statements } = fakeClient({ current });

    const res = await post("3");

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json).toHaveBeenCalledWith({ error: expect.stringContaining(current) });
    expect(statements).not.toContain("UPDATE state_history");
    expect(statements).toContain("ROLLBACK");
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("AC17: an order that does not exist: 404", async () => {
    const { client } = fakeClient({ exists: false });

    const res = await post("999");

    expect(res.status).toHaveBeenCalledWith(404);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it.each(["abc", "0", "-1", "1.5", "01", "2147483648", ""])("AC17: id %p is rejected with 400 before touching the database", async (id) => {
    const res = await post(id);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(getDBConnection).not.toHaveBeenCalled();
  });

  it("AC15: a database error rolls back, releases the connection and answers 500", async () => {
    const { client, statements } = fakeClient({ failOn: "INSERT" });

    const res = await post("16");

    expect(statements).toContain("ROLLBACK");
    expect(statements).not.toContain("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
  });

  it.each(["GET", "PATCH"])("returns 405 with an Allow header for %s", async (method) => {
    const res = await post("16", method);

    expect(res.setHeader).toHaveBeenCalledWith("Allow", "POST");
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
