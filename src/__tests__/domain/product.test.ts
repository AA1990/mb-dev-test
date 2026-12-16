import { matchesAlbumTitle, resolveTags, validateNewProduct } from "@/domain/product";
import CustomError from "@/types/api";

const NOW = new Date("2026-12-16T12:00:00Z");
const valid = { model: "GLA", description: "quidem molestiae enim", year: 2026, gears: 6, tags: ["SUV"] };

function problemsOf(body: unknown): string[] {
  try {
    validateNewProduct(body, NOW);
  } catch (error) {
    expect(error).toBeInstanceOf(CustomError);
    expect((error as CustomError).code).toBe(400);
    return (error as CustomError).details ?? [];
  }
  throw new Error("expected the product to be rejected");
}

describe("validateNewProduct", () => {
  it("AC7: accepts a valid product and trims its text", () => {
    expect(validateNewProduct({ ...valid, model: " GLA ", tags: [" SUV "] }, NOW)).toEqual(valid);
  });

  it("AC9: tags are optional", () => {
    const { tags, ...withoutTags } = valid;
    expect(validateNewProduct(withoutTags, NOW).tags).toEqual([]);
  });

  it("AC10: repeated tags, in any case, are kept once with their first spelling", () => {
    expect(validateNewProduct({ ...valid, tags: ["SUV", "suv", "Petrol", " SUV"] }, NOW).tags).toEqual(["SUV", "Petrol"]);
  });

  it.each([
    ["model missing", { ...valid, model: undefined }, "model is required"],
    ["model blank", { ...valid, model: "  " }, "model is required"],
    ["model too long", { ...valid, model: "x".repeat(101) }, "model must be at most 100 characters"],
    ["description missing", { ...valid, description: "" }, "description is required"],
    ["year as text", { ...valid, year: "2026" }, "year must be an integer from 1886 to 2027"],
    ["year before 1886", { ...valid, year: 1885 }, "year must be an integer from 1886 to 2027"],
    ["year after next year", { ...valid, year: 2028 }, "year must be an integer from 1886 to 2027"],
    ["gears zero", { ...valid, gears: 0 }, "gears must be an integer from 1 to 20"],
    ["gears decimal", { ...valid, gears: 6.5 }, "gears must be an integer from 1 to 20"],
    ["tags not a list", { ...valid, tags: "SUV" }, "tags must be a list of non-empty names"],
    ["blank tag", { ...valid, tags: ["SUV", " "] }, "tags must be a list of non-empty names"],
  ])("AC9: rejects %s", (_, body, problem) => {
    expect(problemsOf(body)).toEqual([problem]);
  });

  it("AC9: reports every invalid field at once", () => {
    expect(problemsOf({})).toEqual([
      "model is required",
      "description is required",
      "year must be an integer from 1886 to 2027",
      "gears must be an integer from 1 to 20",
    ]);
  });

  it.each([null, "text", 5])("AC9: rejects a body that is not an object: %p", (body) => {
    expect(problemsOf(body)).toHaveLength(4);
  });
});

describe("matchesAlbumTitle", () => {
  const titles = ["quidem molestiae enim", "sunt qui excepturi placeat culpa"];

  it.each(["quidem molestiae enim", "Quidem Molestiae Enim", "  quidem molestiae enim  "])(
    "AC8, A3: %p matches",
    (description) => {
      expect(matchesAlbumTitle(description, titles)).toBe(true);
    }
  );

  it.each(["quidem molestiae", "quidem molestiae enim!", ""])("AC8, A3: %p does not match", (description) => {
    expect(matchesAlbumTitle(description, titles)).toBe(false);
  });
});

describe("resolveTags", () => {
  const existing = [
    { tagId: 3, name: "Petrol" },
    { tagId: 1, name: "SUV" },
    { tagId: 7, name: "suv" },
  ];

  it("AC10, A14: matches case-insensitively and keeps the stored spelling", () => {
    expect(resolveTags(["suv", "PETROL"], existing)).toEqual([
      { tagId: 1, name: "SUV" },
      { tagId: 3, name: "Petrol" },
    ]);
  });

  it("AC10, A15: rejects unknown tags, naming them and listing the valid ones", () => {
    expect(() => resolveTags(["SUV", "Electric", "Hybrid"], existing)).toThrow(
      "Unknown tags: Electric, Hybrid. Valid tags: SUV, Petrol."
    );
  });

  it("AC10: no tags requested, no tags resolved", () => {
    expect(resolveTags([], existing)).toEqual([]);
  });
});
