// The API answers errors as { error: string }. Shows that message, or a fallback for network failures.
export function apiErrorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { error?: unknown } } } | null)?.response?.data?.error;
  return typeof message === "string" ? message : fallback;
}

// Field-level problems of a validation error ({ error, details: string[] }), or none.
export function apiErrorDetails(error: unknown): string[] {
  const details = (error as { response?: { data?: { details?: unknown } } } | null)?.response?.data?.details;
  return Array.isArray(details) ? details.filter((detail): detail is string => typeof detail === "string") : [];
}
