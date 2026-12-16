import { getDBConnection } from "@/database/database";
import { changeOrderStatus } from "@/database/orderStatus";
import { nextStatus } from "@/domain/orderStatus";
import { allowMethods, parseId, sendError } from "@/server/http";
import { RESPONSE_CODES } from "@/types/api";
import { NextApiRequest, NextApiResponse } from "next";

// POST, not PATCH: the client asks for "the next status" and the server decides which one (SPEC A10).
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["POST"])) {
    return;
  }
  try {
    // Validate the id before touching the database.
    const orderId = parseId(req.query.id);
    const change = await changeOrderStatus(getDBConnection(), orderId, nextStatus);
    res.status(RESPONSE_CODES.OK).json(change);
  } catch (error) {
    sendError(res, "Error moving the order to its next status", error);
  }
}
