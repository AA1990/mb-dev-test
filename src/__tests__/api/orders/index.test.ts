import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/orders";
import { getDBConnection } from "@/database/database";

// Mock the database connection
jest.mock("@/database/database", () => ({
  getDBConnection: jest.fn(),
}));

describe("GET /api/orders", () => {
  let req: Partial<NextApiRequest>;
  let res: Partial<NextApiResponse>;

  const mockQuery = jest.fn();
  const mockRelease = jest.fn();
  const mockConnect = jest.fn().mockResolvedValue({
    query: mockQuery,
    release: mockRelease,
  });

  beforeEach(() => {
    (getDBConnection as jest.Mock).mockReturnValue({
      connect: mockConnect,
    });
    req = {
      method: "GET",
    };
    res = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };
  });

  it("should return 200 and the list of orders", async () => {
    const mockOrders = [{ order_id: 1 }, { order_id: 2 }];
    mockQuery.mockResolvedValueOnce({ rows: mockOrders });

    await handler(req as NextApiRequest, res as NextApiResponse);

    expect(mockConnect).toHaveBeenCalled();
    expect(mockQuery).toHaveBeenCalledWith("SELECT order_id FROM orders");
    expect(mockRelease).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(200);
    expect(res.json).toHaveBeenCalledWith(mockOrders);
  });

  it("should return 500 if there is an error", async () => {
    const mockError = new Error("Database error");
    mockQuery.mockRejectedValueOnce(mockError);

    await handler(req as NextApiRequest, res as NextApiResponse);

    expect(mockConnect).toHaveBeenCalled();
    expect(mockQuery).toHaveBeenCalledWith("SELECT order_id FROM orders");
    expect(mockRelease).toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(500);
    expect(res.json).toHaveBeenCalledWith({ error: "Internal Server Error" });
  });
});