import { canCancel, nextStatus } from "@/domain/orderStatus";

describe("nextStatus", () => {
  it.each([
    ["Pending", "Shipped"],
    ["Shipped", "Delivered"],
    ["Delivered", null],
    ["Cancelled", null],
    ["Unknown", null],
    [null, null],
  ])("AC5, AC14, AC16: %s -> %s", (status, expected) => {
    expect(nextStatus(status)).toBe(expected);
  });
});

describe("canCancel", () => {
  it.each([
    ["Pending", true],
    ["Shipped", false],
    ["Delivered", false],
    ["Cancelled", false],
    ["Unknown", false],
    [null, false],
  ])("AC5, A12: %s -> %s", (status, expected) => {
    expect(canCancel(status)).toBe(expected);
  });
});
