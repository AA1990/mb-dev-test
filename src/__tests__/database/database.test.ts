/** @jest-environment node */
import { types } from "pg";
import { parseUtcTimestamp } from "@/database/database";

describe("parseUtcTimestamp", () => {
  it("F6: reads a timestamp without time zone as UTC, whatever the local time zone", () => {
    expect(parseUtcTimestamp("2026-12-16 10:14:52.456524").toISOString()).toBe("2026-12-16T10:14:52.456Z");
  });

  it("F6: reads a timestamp without fractional seconds", () => {
    expect(parseUtcTimestamp("2026-01-01 00:00:00").toISOString()).toBe("2026-01-01T00:00:00.000Z");
  });

  it("F6: is the parser pg uses for TIMESTAMP columns", () => {
    expect(types.getTypeParser(types.builtins.TIMESTAMP)).toBe(parseUtcTimestamp);
  });
});
