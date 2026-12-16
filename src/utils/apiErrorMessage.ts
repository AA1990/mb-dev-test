// The API answers errors as { error: string }. Shows that message, or a fallback for network failures.
export function apiErrorMessage(error: unknown, fallback: string): string {
  const message = (error as { response?: { data?: { error?: unknown } } } | null)?.response?.data?.error;
  return typeof message === "string" ? message : fallback;
}
