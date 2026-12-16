import { formatDateTime } from "@/utils/formatDateTime";

describe("formatDateTime", () => {
  it("AC4: formats an ISO date with day, month name, year and time", () => {
    expect(formatDateTime("2026-12-16T10:14:52.456Z")).toMatch(/^\d{1,2} Dec 2026, \d{2}:\d{2}$/);
  });

  it("AC4: shows a dash when there is no date", () => {
    expect(formatDateTime(null)).toBe("-");
  });
});
