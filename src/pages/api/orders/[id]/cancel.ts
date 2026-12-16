import { getDBConnection } from "@/database/database";
import { changeOrderStatus } from "@/database/orderStatus";
import { canCancel } from "@/domain/orderStatus";
import { allowMethods, parseId, sendError } from "@/server/http";
import { RESPONSE_CODES } from "@/types/api";
import { NextApiRequest, NextApiResponse } from "next";

// Not in the assignment: the table has a Cancel column and button, and the rule is inferred (SPEC A12).
// Same transaction as Next Step, only the target status differs.
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["POST"])) {
    return;
  }
  try {
    const orderId = parseId(req.query.id);
    const change = await changeOrderStatus(getDBConnection(), orderId, (current) =>
      canCancel(current) ? "Cancelled" : null
    );
    res.status(RESPONSE_CODES.OK).json(change);
  } catch (error) {
    sendError(res, "Error cancelling the order", error);
  }
}
