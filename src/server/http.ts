import { NextApiRequest, NextApiResponse } from "next";
import CustomError, { RESPONSE_CODES } from "@/types/api";

// Answers 405 with an Allow header when the method is not supported, so no request is left hanging.
export function allowMethods(req: NextApiRequest, res: NextApiResponse, methods: readonly string[]): boolean {
  if (req.method !== undefined && methods.includes(req.method)) {
    return true;
  }
  res.setHeader("Allow", methods.join(", "));
  res.status(RESPONSE_CODES.METHOD_NOT_ALLOWED).json({ error: `Method ${req.method} not allowed` });
  return false;
}

// Expected failures (CustomError) keep their status and message. Anything else is a bug or an outage:
// it is logged and the client gets a generic 500 without internal details.
export function sendError(res: NextApiResponse, context: string, error: unknown): void {
  if (error instanceof CustomError) {
    res.status(error.code).json(error.details ? { error: error.message, details: error.details } : { error: error.message });
    return;
  }
  console.error(`${context}:`, error);
  res.status(RESPONSE_CODES.INTERNAL_SERVER_ERROR).json({ error: "Internal Server Error" });
}

// Ids are SERIAL columns: positive integers that fit in a PostgreSQL INT.
const MAX_INT = 2_147_483_647;

export function parseId(value: string | string[] | undefined): number {
  const id = typeof value === "string" && /^[1-9]\d*$/.test(value) ? Number(value) : NaN;
  if (!(id <= MAX_INT)) {
    throw new CustomError(RESPONSE_CODES.BAD_REQUEST, `Invalid id ${JSON.stringify(value)}: expected a positive integer.`);
  }
  return id;
}
