export interface GonexarErrorDetails {
  errorCode?: string | null;
  httpStatus?: number | null;
  cause?: unknown;
}

/** Every failure the SDK reports. */
export class GonexarError extends Error {
  /**
   * The API's own code when the failure came from it (`KEY-004`, `BUS-102`, `PLAN_NOT_ACTIVE`,
   * `INVALID_OPERATION_INPUT`...).
   */
  readonly errorCode: string | null;
  /** The HTTP status of the API's answer. */
  readonly httpStatus: number | null;

  constructor(message: string, details: GonexarErrorDetails = {}) {
    super(message, "cause" in details ? { cause: details.cause } : undefined);
    this.errorCode = details.errorCode ?? null;
    this.httpStatus = details.httpStatus ?? null;
  }

  // Literal names, not constructor.name: a minifier renames the classes.
  static {
    this.prototype.name = "GonexarError";
  }
}

/** The API rejected the API key (`KEY-*`, HTTP 401, or 403 on a revoked key). */
export class InvalidApiKeyError extends GonexarError {
  static {
    this.prototype.name = "InvalidApiKeyError";
  }
}

/** The plan does not allow the request (`BUS-*`, `PLAN_NOT_ACTIVE`, `*_LIMIT`). */
export class PlanRestrictionError extends GonexarError {
  static {
    this.prototype.name = "PlanRestrictionError";
  }
}

/** The request was refused as malformed or invalid (other 4xx answers). */
export class InvalidRequestError extends GonexarError {
  /** The fields the API pointed out, when it did. */
  readonly fields: readonly string[];

  constructor(message: string, details: GonexarErrorDetails & { fields?: readonly string[] } = {}) {
    super(message, details);
    this.fields = [...(details.fields ?? [])];
  }

  static {
    this.prototype.name = "InvalidRequestError";
  }
}

/** The API's rate limit was hit (HTTP 429). Retrying later can succeed. */
export class RateLimitedError extends GonexarError {
  /** The wait the answer asked for in its `Retry-After` header, when it sent one in seconds. */
  readonly retryAfterSeconds: number | null;

  constructor(
    message: string,
    details: GonexarErrorDetails & { retryAfterSeconds?: number | null } = {},
  ) {
    super(message, details);
    this.retryAfterSeconds = details.retryAfterSeconds ?? null;
  }

  static {
    this.prototype.name = "RateLimitedError";
  }
}

/** The API failed (HTTP 5xx). */
export class ServerError extends GonexarError {
  static {
    this.prototype.name = "ServerError";
  }
}

/** No complete answer arrived: no connection, timeout, TLS failure. */
export class NetworkError extends GonexarError {
  static {
    this.prototype.name = "NetworkError";
  }
}

/** An answer arrived but did not have the shape the SDK or an interpreter expected. */
export class InterpretationError extends GonexarError {
  static {
    this.prototype.name = "InterpretationError";
  }
}
