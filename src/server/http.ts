import { NextApiRequest, NextApiResponse } from "next";
import { RESPONSE_CODES } from "@/types/api";

// Answers 405 with an Allow header when the method is not supported, so no request is left hanging.
export function allowMethods(req: NextApiRequest, res: NextApiResponse, methods: readonly string[]): boolean {
  if (req.method !== undefined && methods.includes(req.method)) {
    return true;
  }
  res.setHeader("Allow", methods.join(", "));
  res.status(405).json({ error: `Method ${req.method} not allowed` });
  return false;
}

export function internalServerError(res: NextApiResponse, context: string, error: unknown): void {
  console.error(`${context}:`, error);
  res.status(RESPONSE_CODES.INTERNAL_SERVER_ERROR).json({ error: "Internal Server Error" });
}
