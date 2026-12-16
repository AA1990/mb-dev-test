// Status rules shared by the API (to validate transitions) and the table (to enable buttons),
// so each rule lives in exactly one place.
export const ORDER_STATUSES = ["Pending", "Shipped", "Delivered", "Cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

// Pending -> Shipped -> Delivered (README, task 3). Delivered and Cancelled are final.
const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  Pending: "Shipped",
  Shipped: "Delivered",
};

// Inferred from the seed data and common practice, not from the README (SPEC A12).
const CANCELLABLE: readonly OrderStatus[] = ["Pending"];

function isOrderStatus(status: string | null): status is OrderStatus {
  return (ORDER_STATUSES as readonly (string | null)[]).includes(status);
}

// Unknown or missing statuses have no next status and cannot be cancelled.
export function nextStatus(status: string | null): OrderStatus | null {
  return isOrderStatus(status) ? (NEXT_STATUS[status] ?? null) : null;
}

export function canCancel(status: string | null): boolean {
  return isOrderStatus(status) && CANCELLABLE.includes(status);
}
