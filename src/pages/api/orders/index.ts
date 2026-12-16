import { getDBConnection } from "@/database/database";
import { findAllOrders } from "@/database/orders";
import { allowMethods, internalServerError } from "@/server/http";
import { RESPONSE_CODES } from "@/types/api";
import { NextApiRequest, NextApiResponse } from "next";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["GET"])) {
    return;
  }
  try {
    // pool.query checks out a connection and always releases it, also when the query fails.
    const orders = await findAllOrders(getDBConnection());
    res.status(RESPONSE_CODES.OK).json(orders);
  } catch (error) {
    internalServerError(res, "Error fetching orders", error);
  }
}
