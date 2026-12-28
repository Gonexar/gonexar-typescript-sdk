/**
 * How much of the SDK's HTTP traffic is logged.
 *
 * The `X-API-KEY` header is always redacted, whatever the level. Use anything other than `NONE`
 * only while debugging: `BODY` logs coordinates and responses.
 */
export const HttpLogLevel = {
  /** No logging. Default. */
  NONE: "NONE",
  /** Request and response lines only. */
  BASIC: "BASIC",
  /** Request and response lines and headers. */
  HEADERS: "HEADERS",
  /** Request and response lines, headers and bodies. */
  BODY: "BODY",
} as const;
export type HttpLogLevel = (typeof HttpLogLevel)[keyof typeof HttpLogLevel];
