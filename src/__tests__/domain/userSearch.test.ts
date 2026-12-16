import { buildUserSearchQuery, parseUserSearchFilters } from "@/domain/userSearch";
import CustomError from "@/types/api";

function problemsOf(query: Record<string, string | string[]>): string[] {
  try {
    parseUserSearchFilters(query);
  } catch (error) {
    expect((error as CustomError).code).toBe(400);
    return (error as CustomError).details ?? [];
  }
  throw new Error("expected the filters to be rejected");
}

describe("parseUserSearchFilters", () => {
  it("AC22: reads every filter", () => {
    expect(
      parseUserSearchFilters({
        model: "GLA",
        description: " molestiae ",
        tags: "SUV, Coupe",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
        gears: "6",
      })
    ).toEqual({
      model: "GLA",
      description: "molestiae",
      tags: ["SUV", "Coupe"],
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      gears: 6,
    });
  });

  it("AC25: accepts tags as a repeated parameter", () => {
    expect(parseUserSearchFilters({ tags: ["SUV", "Coupe,Sedan"] })).toEqual({ tags: ["SUV", "Coupe", "Sedan"] });
  });

  it("AC29: no filters, or only empty ones, is a valid search", () => {
    expect(parseUserSearchFilters({})).toEqual({});
    expect(parseUserSearchFilters({ model: "", tags: ",", gears: " " })).toEqual({});
  });

  it.each([
    [{ startDate: "16/12/2026" }, "startDate must be a date as YYYY-MM-DD"],
    [{ endDate: "2026-02-30" }, "endDate must be a date as YYYY-MM-DD"],
    [{ startDate: "2026-12-31", endDate: "2026-01-01" }, "startDate must not be after endDate"],
    [{ gears: "0" }, "gears must be an integer from 1 to 99"],
    [{ gears: "6.5" }, "gears must be an integer from 1 to 99"],
    [{ gears: "six" }, "gears must be an integer from 1 to 99"],
  ])("AC28: rejects %p", (query, problem) => {
    expect(problemsOf(query)).toEqual([problem]);
  });
});

describe("buildUserSearchQuery", () => {
  it("AC29: without filters there is no WHERE clause", () => {
    const { text, values } = buildUserSearchQuery({});
    expect(text).not.toContain("WHERE");
    expect(values).toEqual([]);
  });

  it("AC22: lists each user once with the matching order ids, ordered by name", () => {
    const { text } = buildUserSearchQuery({});
    expect(text).toContain("ARRAY_AGG(o.order_id ORDER BY o.order_id) AS order_ids");
    expect(text).toMatch(/GROUP BY u\.user_id, u\.name, u\.email\s+ORDER BY u\.name, u\.user_id/);
  });

  it("AC23-AC27: every filter is a condition on the same order, with bind parameters", () => {
    const { text, values } = buildUserSearchQuery({
      model: "GLA",
      description: "enim",
      tags: ["SUV", "Coupe"],
      startDate: "2026-01-01",
      endDate: "2027-01-01",
      gears: 6,
    });
    expect(text).toContain("p.model = $1");
    expect(text).toContain("p.description ILIKE $2 ESCAPE '!'");
    expect(text).toContain("LOWER(t.name) = ANY($3)");
    expect(text).toContain("o.order_date >= $4::date");
    expect(text).toContain("o.order_date < $5::date");
    expect(text).toContain("p.gears = $6");
    expect(values).toEqual(["GLA", "%enim%", ["suv", "coupe"], "2026-01-01", "2027-01-01", 6]);
  });

  it("AC24: % and _ in the description are matched literally", () => {
    expect(buildUserSearchQuery({ description: "50%_off!" }).values).toEqual(["%50!%!_off!!%"]);
  });
});
