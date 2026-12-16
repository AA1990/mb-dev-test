import { getDBConnection } from "@/database/database";
import { NextApiRequest, NextApiResponse } from "next";

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const pool = getDBConnection();
  if (req.method === "GET") {
    try {
      const client = await pool.connect();
      const result = await client.query("SELECT order_id FROM orders");
      client.release();
      res.status(200).json(result.rows);
    } catch (error) {
      console.error("Error fetching users:", error);
      res.status(500).json({ error: "Internal Server Error" });
    }
  }
}
