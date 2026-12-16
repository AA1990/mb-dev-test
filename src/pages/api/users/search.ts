import { getDBConnection } from "@/database/database";
import { buildUserSearchQuery, FoundUser, parseUserSearchFilters } from "@/domain/userSearch";
import { allowMethods, sendError } from "@/server/http";
import { RESPONSE_CODES } from "@/types/api";
import { NextApiRequest, NextApiResponse } from "next";

// GET /api/users/search?model=&description=&tags=&startDate=&endDate=&gears=
// Users who placed at least one order matching every filter given (task 5).
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!allowMethods(req, res, ["GET"])) {
    return;
  }
  try {
    const { text, values } = buildUserSearchQuery(parseUserSearchFilters(req.query));
    const result = await getDBConnection().query<{ user_id: number; name: string; email: string; order_ids: number[] }>(text, values);
    const users: FoundUser[] = result.rows.map((row) => ({
      userId: row.user_id,
      name: row.name,
      email: row.email,
      orderIds: row.order_ids,
    }));
    res.status(RESPONSE_CODES.OK).json(users);
  } catch (error) {
    sendError(res, "Error searching users", error);
  }
}
