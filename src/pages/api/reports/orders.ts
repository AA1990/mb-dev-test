import { getDBConnection } from "@/database/database";
import { ORDERS_REPORT_SQL, OrdersReport, reportWindow } from "@/domain/report";
import { allowMethods, sendError } from "@/server/http";
import { RESPONSE_CODES } from "@/types/api";
import { NextApiRequest, NextApiResponse } from "next";

interface ReportQueryRow {
  product_id: number;
  model: string;
  order_year: number;
  order_month: number;
  status: string | null;
  orders: number;
}

// GET /api/reports/orders: orders per product, year, month and status in the last 12 months.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["GET"])) {
    return;
  }
  try {
    const window = reportWindow(new Date());
    const result = await getDBConnection().query<ReportQueryRow>(ORDERS_REPORT_SQL, [window.from, window.to]);
    const report: OrdersReport = {
      ...window,
      rows: result.rows.map((row) => ({
        productId: row.product_id,
        model: row.model,
        year: row.order_year,
        month: row.order_month,
        status: row.status,
        orders: row.orders,
      })),
    };
    res.status(RESPONSE_CODES.OK).json(report);
  } catch (error) {
    sendError(res, "Error generating the orders report", error);
  }
}
