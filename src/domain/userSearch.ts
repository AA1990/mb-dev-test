import CustomError, { RESPONSE_CODES } from "@/types/api";

export interface UserSearchFilters {
  model?: string;
  description?: string;
  tags?: string[];
  startDate?: string;
  endDate?: string;
  gears?: number;
}

export interface FoundUser {
  userId: number;
  name: string;
  email: string;
  // The user's orders that match every filter: why the user is in the result.
  orderIds: number[];
}

type Query = Partial<Record<string, string | string[]>>;

// Reads the filters from the query string. Empty values mean "no filter". Every problem is reported at once (AC28).
export function parseUserSearchFilters(query: Query): UserSearchFilters {
  const problems: string[] = [];
  const filters: UserSearchFilters = {};
  const single = (name: string): string | undefined => {
    const value = query[name];
    const text = (Array.isArray(value) ? value[0] : value)?.trim();
    return text === "" ? undefined : text;
  };

  filters.model = single("model");
  filters.description = single("description");

  // tags=SUV,Coupe and tags=SUV&tags=Coupe are both accepted.
  const tags = [query.tags ?? []]
    .flat()
    .flatMap((value) => value.split(","))
    .map((tag) => tag.trim())
    .filter((tag) => tag !== "");
  if (tags.length > 0) filters.tags = tags;

  for (const name of ["startDate", "endDate"] as const) {
    const value = single(name);
    if (value === undefined) continue;
    if (isIsoDate(value)) filters[name] = value;
    else problems.push(`${name} must be a date as YYYY-MM-DD`);
  }
  if (filters.startDate && filters.endDate && filters.startDate > filters.endDate) {
    problems.push("startDate must not be after endDate");
  }

  const gears = single("gears");
  if (gears !== undefined) {
    if (/^[1-9]\d?$/.test(gears)) filters.gears = Number(gears);
    else problems.push("gears must be an integer from 1 to 99");
  }

  if (problems.length > 0) {
    throw new CustomError(RESPONSE_CODES.BAD_REQUEST, "Invalid search filters.", problems);
  }
  return Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== undefined));
}

// A real calendar date: 2026-02-30 is rejected.
function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

// One order must match every filter given, and each user is listed once with those orders (AC22).
// Every value is a bind parameter, so the input can never change the SQL.
export function buildUserSearchQuery(filters: UserSearchFilters): { text: string; values: unknown[] } {
  const conditions: string[] = [];
  const values: unknown[] = [];
  const param = (value: unknown) => {
    values.push(value);
    return `$${values.length}`;
  };

  if (filters.model !== undefined) {
    conditions.push(`p.model = ${param(filters.model)}`);
  }
  if (filters.description !== undefined) {
    conditions.push(`p.description ILIKE ${param(`%${escapeLike(filters.description)}%`)} ESCAPE '${LIKE_ESCAPE}'`);
  }
  if (filters.tags !== undefined) {
    const tags = param(filters.tags.map((tag) => tag.toLowerCase()));
    conditions.push(`EXISTS (
      SELECT 1 FROM products_tags pt JOIN tags t ON t.tag_id = pt.tag_id
      WHERE pt.product_id = p.product_id AND LOWER(t.name) = ANY(${tags})
    )`);
  }
  if (filters.startDate !== undefined) {
    conditions.push(`o.order_date >= ${param(filters.startDate)}::date`);
  }
  if (filters.endDate !== undefined) {
    conditions.push(`o.order_date < ${param(filters.endDate)}::date`);
  }
  if (filters.gears !== undefined) {
    conditions.push(`p.gears = ${param(filters.gears)}`);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join("\n    AND ")}` : "";
  const text = `
  SELECT u.user_id, u.name, u.email, ARRAY_AGG(o.order_id ORDER BY o.order_id) AS order_ids
  FROM users u
  JOIN orders o ON o.user_id = u.user_id
  JOIN products p ON p.product_id = o.product_id
  ${where}
  GROUP BY u.user_id, u.name, u.email
  ORDER BY u.name, u.user_id`;
  return { text, values };
}

const LIKE_ESCAPE = "!";

// % and _ typed by the user are matched literally, not as wildcards (AC24).
function escapeLike(text: string): string {
  return text.replace(/[!%_]/g, (char) => `${LIKE_ESCAPE}${char}`);
}
