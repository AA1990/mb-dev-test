// One row of the order table, as returned by GET /api/orders. Dates are ISO 8601 strings.
export interface Order {
  orderId: number;
  user: string | null;
  model: string | null;
  tags: string[];
  orderDate: string;
  status: string | null;
  currentStatusDate: string | null;
}
