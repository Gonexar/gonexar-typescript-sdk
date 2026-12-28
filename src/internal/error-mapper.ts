import {
  type GonexarError,
  InvalidApiKeyError,
  InvalidRequestError,
  PlanRestrictionError,
  RateLimitedError,
  ServerError,
} from "../error/gonexar-error.js";
import { isObject, optString } from "./json-read.js";

/**
 * Turn an error answer into a {@link GonexarError}.
 *
 * The body may come in either envelope:
 *
 * - gateway: `{code, message, timestamp}`, e.g. `KEY-004`, `BUS-102`;
 * - API: `{status, error, message, fields?}`, e.g. `PLAN_NOT_ACTIVE`.
 *
 * An unreadable body still maps by status. `retryAfter` is the answer's `Retry-After` header, read
 * only on a 429.
 */
export function mapError(
  httpStatus: number,
  body: string,
  retryAfter: string | null = null,
): GonexarError {
  const envelope = readEnvelope(body);
  const errorCode = optString(envelope, "code") ?? optString(envelope, "error");
  const message = optString(envelope, "message") ?? `HTTP ${httpStatus}`;
  const details = { errorCode, httpStatus };

  if (errorCode?.startsWith("KEY-")) return new InvalidApiKeyError(message, details);
  if (errorCode !== null && isPlanCode(errorCode))
    return new PlanRestrictionError(message, details);
  if (httpStatus === 401) return new InvalidApiKeyError(message, details);
  if (httpStatus === 429) {
    return new RateLimitedError(message, {
      ...details,
      retryAfterSeconds: retryAfterSeconds(retryAfter),
    });
  }
  if (httpStatus >= 500) return new ServerError(message, details);

  const fields: unknown[] = Array.isArray(envelope["fields"]) ? envelope["fields"] : [];
  return new InvalidRequestError(message, {
    ...details,
    fields: fields.filter((field) => typeof field === "string"),
  });
}

function readEnvelope(body: string) {
  try {
    const envelope: unknown = JSON.parse(body);
    return isObject(envelope) ? envelope : {};
  } catch {
    return {};
  }
}

/** Only the delay-seconds form: an HTTP date would need the server's clock, so it is ignored. */
function retryAfterSeconds(header: string | null): number | null {
  const value = header?.trim() ?? "";
  return /^[0-9]{1,9}$/.test(value) ? Number(value) : null;
}

function isPlanCode(code: string): boolean {
  return code.startsWith("BUS-") || code === "PLAN_NOT_ACTIVE" || code.endsWith("_LIMIT");
}
