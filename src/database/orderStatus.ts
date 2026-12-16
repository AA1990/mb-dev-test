import { Pool, PoolClient } from "pg";
import { OrderStatus } from "@/domain/orderStatus";
import CustomError, { RESPONSE_CODES } from "@/types/api";

export interface StatusChange {
  orderId: number;
  status: OrderStatus;
  currentStatusDate: string;
}

// Same rule as the order list: the latest current row wins (SPEC A1).
const CURRENT_STATUS_SQL = `
  SELECT s.state_name
  FROM state_history sh
  JOIN states s ON s.state_id = sh.state_id
  WHERE sh.order_id = $1 AND sh.current_state
  ORDER BY sh.history_id DESC
  LIMIT 1`;

// Moves an order to the status chosen by `target`, which returns null when the change is not allowed.
// One transaction: the order row is locked first, so two concurrent clicks are applied one after the
// other and the second sees the status written by the first (AC15). Clearing every current row also
// repairs orders that have more than one (SPEC F1).
export async function changeOrderStatus(
  pool: Pick<Pool, "connect">,
  orderId: number,
  target: (current: string | null) => OrderStatus | null
): Promise<StatusChange> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const order = await client.query("SELECT order_id FROM orders WHERE order_id = $1 FOR UPDATE", [orderId]);
    if (order.rowCount === 0) {
      throw new CustomError(RESPONSE_CODES.NOT_FOUND, `Order ${orderId} does not exist.`);
    }
    const current = await currentStatus(client, orderId);
    const next = target(current);
    if (next === null) {
      throw new CustomError(RESPONSE_CODES.CONFLICT, `Order ${orderId} is ${current ?? "without a status"} and cannot change to the requested status.`);
    }
    await client.query("UPDATE state_history SET current_state = FALSE WHERE order_id = $1 AND current_state", [orderId]);
    const inserted = await client.query<{ change_date: Date }>(
      `INSERT INTO state_history (order_id, state_id, current_state)
       SELECT $1, state_id, TRUE FROM states WHERE state_name = $2
       RETURNING change_date`,
      [orderId, next]
    );
    const row = inserted.rows[0];
    if (row === undefined) {
      throw new Error(`Status ${next} is missing from the states table.`);
    }
    await client.query("COMMIT");
    return { orderId, status: next, currentStatusDate: row.change_date.toISOString() };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function currentStatus(client: PoolClient, orderId: number): Promise<string | null> {
  const result = await client.query<{ state_name: string }>(CURRENT_STATUS_SQL, [orderId]);
  return result.rows[0]?.state_name ?? null;
}
