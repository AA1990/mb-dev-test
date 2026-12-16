/** @jest-environment node */
import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/users/search";
import { getDBConnection } from "@/database/database";

jest.mock("@/database/database", () => ({ getDBConnection: jest.fn() }));

const mockQuery = jest.fn();

async function get(query: Record<string, string>, method = "GET") {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  await handler({ method, query } as unknown as NextApiRequest, res as unknown as NextApiResponse);
  return res;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (getDBConnection as jest.Mock).mockReturnValue({ query: mockQuery });
});

describe("GET /api/users/search", () => {
  it("AC22: returns the matching users", async () => {
    mockQuery.mockResolvedValueOnce({
      rows: [{ user_id: 1, name: "John Doe", email: "john.doe@example.com", order_ids: [1, 13] }],
    });

    const res = await get({ model: "GLA", tags: "SUV" });

    expect(mockQuery).toHaveBeenCalledWith(expect.stringContaining("p.model = $1"), ["GLA", ["suv"]]);
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith([
      { userId: 1, name: "John Doe", email: "john.doe@example.com", orderIds: [1, 13] },
    ]);
  });

  it("AC28: invalid filters: 400 with every problem, without querying", async () => {
    const res = await get({ startDate: "yesterday", gears: "0" });

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: "Invalid search filters.",
      details: ["startDate must be a date as YYYY-MM-DD", "gears must be an integer from 1 to 99"],
    });
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("returns 500 without details when the query fails", async () => {
    mockQuery.mockRejectedValueOnce(new Error("Database error"));

    const res = await get({});

    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
  });

  it("returns 405 with an Allow header for POST", async () => {
    const res = await get({}, "POST");

    expect(res.setHeader).toHaveBeenCalledWith("Allow", "GET");
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
