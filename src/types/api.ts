export enum METHOD {
  GET = "GET",
  POST = "POST",
  DELETE = "DELETE",
}

export default class CustomError extends Error {
  constructor(
    public code: ValueOf<typeof RESPONSE_CODES>,
    public message: string,
    // Field-level problems for validation errors, e.g. ["year must be an integer"].
    public details?: string[]
  ) {
    // Passing the message to Error keeps it in stack traces and logs.
    super(message);
  }
}

export const RESPONSE_CODES = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  METHOD_NOT_ALLOWED: 405,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
} as const;

export type ValueOf<T> = T[keyof T];
