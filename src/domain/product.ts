import CustomError, { RESPONSE_CODES } from "@/types/api";

// Valid descriptions are the titles of these albums (README, task 2). Also used by the form for suggestions.
export const ALBUMS_URL = "https://jsonplaceholder.typicode.com/albums";

export interface NewProduct {
  model: string;
  description: string;
  year: number;
  gears: number;
  tags: string[];
}

export interface Tag {
  tagId: number;
  name: string;
}

// First car: the Benz Patent-Motorwagen, 1886. Next year's models may already be on sale (SPEC A11).
const FIRST_CAR_YEAR = 1886;
// products.model and tags.name are VARCHAR(100).
const MAX_NAME_LENGTH = 100;

// Checks the whole payload and reports every invalid field at once, so the form can be fixed in one go.
export function validateNewProduct(body: unknown, now: Date = new Date()): NewProduct {
  const input = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const problems: string[] = [];
  const latestYear = now.getFullYear() + 1;

  const text = (field: string, maxLength?: number): string => {
    const value = input[field];
    if (typeof value !== "string" || value.trim() === "") {
      problems.push(`${field} is required`);
      return "";
    }
    if (maxLength !== undefined && value.trim().length > maxLength) {
      problems.push(`${field} must be at most ${maxLength} characters`);
    }
    return value.trim();
  };
  const integer = (field: string, min: number, max: number): number => {
    const value = input[field];
    if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
      problems.push(`${field} must be an integer from ${min} to ${max}`);
      return 0;
    }
    return value;
  };

  const product: NewProduct = {
    model: text("model", MAX_NAME_LENGTH),
    description: text("description"),
    year: integer("year", FIRST_CAR_YEAR, latestYear),
    gears: integer("gears", 1, 20),
    tags: tagNames(input.tags, problems),
  };
  if (problems.length > 0) {
    throw new CustomError(RESPONSE_CODES.BAD_REQUEST, "Invalid product.", problems);
  }
  return product;
}

// Tags are optional. Names are trimmed and repeated names, in any case, are kept once (SPEC A14).
function tagNames(value: unknown, problems: string[]): string[] {
  if (value === undefined) {
    return [];
  }
  if (!Array.isArray(value) || value.some((tag) => typeof tag !== "string" || tag.trim() === "")) {
    problems.push("tags must be a list of non-empty names");
    return [];
  }
  const unique = new Map<string, string>();
  for (const tag of value as string[]) {
    unique.set(tag.trim().toLowerCase(), unique.get(tag.trim().toLowerCase()) ?? tag.trim());
  }
  return [...unique.values()];
}

// The description must equal an album title, ignoring surrounding spaces and case (SPEC A3).
export function matchesAlbumTitle(description: string, titles: readonly string[]): boolean {
  const wanted = normalize(description);
  return titles.some((title) => normalize(title) === wanted);
}

// Only existing tags can be used (SPEC A15). Matched case-insensitively; with duplicate names the lowest id wins (F4).
export function resolveTags(requested: readonly string[], existing: readonly Tag[]): Tag[] {
  const byName = new Map<string, Tag>();
  for (const tag of [...existing].sort((a, b) => a.tagId - b.tagId)) {
    if (!byName.has(normalize(tag.name))) byName.set(normalize(tag.name), tag);
  }
  const unknown = requested.filter((name) => !byName.has(normalize(name)));
  if (unknown.length > 0) {
    const valid = [...byName.values()].map((tag) => tag.name).join(", ");
    throw new CustomError(RESPONSE_CODES.BAD_REQUEST, `Unknown tags: ${unknown.join(", ")}. Valid tags: ${valid}.`);
  }
  return requested.map((name) => byName.get(normalize(name)) as Tag);
}

function normalize(text: string): string {
  return text.trim().toLowerCase();
}
