import { Pool } from "pg";
import { Order } from "@/types/order";

type Queryable = Pick<Pool, "query">;

interface OrderRow {
  order_id: number;
  user_name: string | null;
  model: string | null;
  tags: string[];
  order_date: Date;
  status: string | null;
  status_date: Date | null;
}

// The current status is the latest current_state row: the seed has orders with two (SPEC A1, F1).
// LEFT JOINs keep an order visible even if its user, product, tags or status are missing.
export const FIND_ALL_ORDERS_SQL = `
  SELECT o.order_id,
         u.name AS user_name,
         p.model,
         o.order_date,
         cs.state_name AS status,
         cs.change_date AS status_date,
         COALESCE(array_agg(DISTINCT t.name ORDER BY t.name) FILTER (WHERE t.name IS NOT NULL), '{}') AS tags
  FROM orders o
  LEFT JOIN users u ON u.user_id = o.user_id
  LEFT JOIN products p ON p.product_id = o.product_id
  LEFT JOIN LATERAL (
    SELECT s.state_name, sh.change_date
    FROM state_history sh
    JOIN states s ON s.state_id = sh.state_id
    WHERE sh.order_id = o.order_id AND sh.current_state
    ORDER BY sh.history_id DESC
    LIMIT 1
  ) cs ON TRUE
  LEFT JOIN products_tags pt ON pt.product_id = o.product_id
  LEFT JOIN tags t ON t.tag_id = pt.tag_id
  GROUP BY o.order_id, u.name, p.model, cs.state_name, cs.change_date
  ORDER BY o.order_id`;

export function toOrder(row: OrderRow): Order {
  return {
    orderId: row.order_id,
    user: row.user_name,
    model: row.model,
    tags: row.tags,
    orderDate: row.order_date.toISOString(),
    status: row.status,
    currentStatusDate: row.status_date?.toISOString() ?? null,
  };
}

export async function findAllOrders(db: Queryable): Promise<Order[]> {
  const result = await db.query<OrderRow>(FIND_ALL_ORDERS_SQL);
  return result.rows.map(toOrder);
}
