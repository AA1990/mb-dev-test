/** @jest-environment node */
import { NextApiRequest, NextApiResponse } from "next";
import handler from "@/pages/api/products";
import { getDBConnection } from "@/database/database";
import { fetchAlbumTitles } from "@/server/albums";
import CustomError from "@/types/api";

jest.mock("@/database/database", () => ({ getDBConnection: jest.fn() }));
jest.mock("@/server/albums", () => ({ fetchAlbumTitles: jest.fn() }));

const TAGS = [
  { tag_id: 1, name: "SUV" },
  { tag_id: 2, name: "Mercedes" },
  { tag_id: 3, name: "Petrol" },
];
const body = { model: "GLA", description: "Quidem Molestiae Enim", year: 2026, gears: 6, tags: ["suv", "Petrol"] };

function fakeClient({ failOn = "" } = {}) {
  const statements: string[] = [];
  const query = jest.fn(async (sql: string) => {
    statements.push(sql.trim().split(/\s+/).slice(0, 3).join(" "));
    if (failOn !== "" && sql.includes(failOn)) throw new Error("Database error");
    if (sql.startsWith("SELECT tag_id")) return { rows: TAGS };
    if (sql.startsWith("INSERT INTO products ")) return { rows: [{ product_id: 28 }] };
    return { rows: [] };
  });
  const client = { query, release: jest.fn() };
  (getDBConnection as jest.Mock).mockReturnValue({ connect: jest.fn().mockResolvedValue(client) });
  return { client, statements };
}

async function post(payload: unknown, method = "POST") {
  const res = {
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    setHeader: jest.fn().mockReturnThis(),
  };
  await handler({ method, body: payload } as NextApiRequest, res as unknown as NextApiResponse);
  return res;
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.spyOn(console, "error").mockImplementation(() => {});
  (fetchAlbumTitles as jest.Mock).mockResolvedValue(["quidem molestiae enim", "sunt qui excepturi placeat culpa"]);
});

describe("POST /api/products", () => {
  it("AC7, AC10: stores the product with its existing tags and returns 201", async () => {
    const { client, statements } = fakeClient();

    const res = await post(body);

    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith({
      productId: 28,
      model: "GLA",
      description: "Quidem Molestiae Enim",
      year: 2026,
      gears: 6,
      tags: ["SUV", "Petrol"],
    });
    expect(client.query).toHaveBeenCalledWith(expect.stringContaining("INSERT INTO products_tags"), [28, [1, 3]]);
    expect(statements).toEqual(["BEGIN", "SELECT tag_id, name", "INSERT INTO products", "INSERT INTO products_tags", "COMMIT"]);
    expect(client.release).toHaveBeenCalledTimes(1);
  });

  it("AC7: a product without tags stores no tag links", async () => {
    const { statements } = fakeClient();

    const res = await post({ ...body, tags: [] });

    expect(res.status).toHaveBeenCalledWith(201);
    expect(statements).not.toContain("INSERT INTO products_tags");
  });

  it("AC8: a description that matches no album title: 400, nothing stored", async () => {
    fakeClient();

    const res = await post({ ...body, description: "Not an album" });

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: 'The description "Not an album" does not match any album title.' });
    expect(getDBConnection).not.toHaveBeenCalled();
  });

  it("AC9: an invalid payload: 400 with every problem, before calling the albums service", async () => {
    const res = await post({ model: "GLA" });

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Invalid product.", details: expect.arrayContaining(["description is required"]) });
    expect(fetchAlbumTitles).not.toHaveBeenCalled();
  });

  it("AC10, A15: an unknown tag: 400 listing the valid tags, rolled back", async () => {
    const { statements } = fakeClient();

    const res = await post({ ...body, tags: ["SUV", "Electric"] });

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "Unknown tags: Electric. Valid tags: SUV, Mercedes, Petrol." });
    expect(statements).not.toContain("INSERT INTO products");
    expect(statements).toContain("ROLLBACK");
  });

  it("AC11: the albums service is unavailable: 502, nothing stored", async () => {
    (fetchAlbumTitles as jest.Mock).mockRejectedValue(new CustomError(502, "Could not validate the description: the albums service is unavailable."));

    const res = await post(body);

    expect(res.status).toHaveBeenCalledWith(502);
    expect(getDBConnection).not.toHaveBeenCalled();
  });

  it("AC12: a failure while storing the tag links rolls back the product too", async () => {
    const { client, statements } = fakeClient({ failOn: "products_tags" });

    const res = await post(body);

    expect(statements).toContain("ROLLBACK");
    expect(statements).not.toContain("COMMIT");
    expect(client.release).toHaveBeenCalledTimes(1);
    expect(res.status).toHaveBeenCalledWith(500);
  });

  it.each(["GET", "PUT"])("returns 405 with an Allow header for %s", async (method) => {
    const res = await post(body, method);

    expect(res.setHeader).toHaveBeenCalledWith("Allow", "POST");
    expect(res.status).toHaveBeenCalledWith(405);
  });
});
