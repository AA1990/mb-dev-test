import axios from "axios";
import CustomError, { RESPONSE_CODES } from "@/types/api";

export const ALBUMS_URL = "https://jsonplaceholder.typicode.com/albums";
const TIMEOUT_MS = 5_000;

// Fetched on every request, so a new album is valid at once (SPEC A4). If the service is down, slow or
// answers something unexpected, the product cannot be validated: 502, and nothing is stored (AC11).
export async function fetchAlbumTitles(): Promise<string[]> {
  let data: unknown;
  try {
    ({ data } = await axios.get(ALBUMS_URL, { timeout: TIMEOUT_MS }));
  } catch (error) {
    throw new CustomError(RESPONSE_CODES.BAD_GATEWAY, "Could not validate the description: the albums service is unavailable.");
  }
  if (!Array.isArray(data)) {
    throw new CustomError(RESPONSE_CODES.BAD_GATEWAY, "Could not validate the description: unexpected answer from the albums service.");
  }
  return data
    .map((album: unknown) => (album as { title?: unknown } | null)?.title)
    .filter((title): title is string => typeof title === "string");
}
