export const HEADER_API_KEY = "X-API-KEY";

/** The headers that authenticate every request of the SDK. */
export function authHeaders(apiKey: string): Record<string, string> {
  return { [HEADER_API_KEY]: apiKey };
}
