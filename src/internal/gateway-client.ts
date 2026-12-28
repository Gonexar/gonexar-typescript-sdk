import { authHeaders } from "../auth/api-key.js";
import { HttpLogging } from "../auth/http-logging.js";
import type { GonexarConfig } from "../config.js";
import { NetworkError } from "../error/gonexar-error.js";
import type { AnalysisRequest } from "../request/analysis-request.js";
import type { AnalysisResult } from "../result/analysis-result.js";
import { mapError } from "./error-mapper.js";
import { parseResponse } from "./response-parser.js";
import { VERSION } from "./version.js";

const ANALYSIS_URL = "https://api.gonexar.com/v1/analysis";
const HEADER_CLIENT_REQUEST_ID = "X-Client-Request-Id";
const HEADER_REQUEST_ID = "X-Request-Id";
const HEADER_RETRY_AFTER = "Retry-After";
const MAX_CLIENT_REQUEST_ID_LENGTH = 128;

/** The only HTTP call the SDK makes: `POST /v1/analysis` on the Gonexar gateway. */
export class GatewayClient {
  readonly #config: GonexarConfig;
  readonly #logging: HttpLogging;

  constructor(config: GonexarConfig) {
    this.#config = config;
    this.#logging = new HttpLogging(config);
  }

  async analyze(request: AnalysisRequest, clientRequestId?: string): Promise<AnalysisResult> {
    const headers = new Headers({
      "Content-Type": "application/json",
      "User-Agent": `gonexar-typescript-sdk/${VERSION}`,
      ...authHeaders(this.#config.apiKey),
    });
    if (clientRequestId !== undefined) {
      checkClientRequestId(clientRequestId);
      headers.set(HEADER_CLIENT_REQUEST_ID, clientRequestId);
    }

    const { response, body } = await this.#post(headers, JSON.stringify(request));
    if (!response.ok) {
      throw mapError(response.status, body, response.headers.get(HEADER_RETRY_AFTER));
    }
    return parseResponse(
      body,
      response.headers.get(HEADER_REQUEST_ID),
      response.headers.get(HEADER_CLIENT_REQUEST_ID) ?? clientRequestId ?? null,
    );
  }

  async #post(headers: Headers, content: string): Promise<{ response: Response; body: string }> {
    this.#logging.request("POST", ANALYSIS_URL, headers, content);
    let response: Response;
    let body: string;
    try {
      response = await fetch(ANALYSIS_URL, {
        method: "POST",
        headers,
        body: content,
        // The API key never follows a redirect to another host.
        redirect: "manual",
        signal: AbortSignal.timeout(this.#config.timeoutMs),
      });
      body = await response.text();
    } catch (error) {
      throw new NetworkError(describe(error), { cause: error });
    }
    this.#logging.response(response.status, ANALYSIS_URL, response.headers, body);
    return { response, body };
  }
}

/** `fetch` only says "fetch failed"; what happened is in the error's cause. */
function describe(error: unknown): string {
  if (!(error instanceof Error)) return String(error);
  const { cause } = error;
  if (!(cause instanceof Error)) return error.message;
  // A refused connection comes as an AggregateError without message, only with a code.
  const reason = cause.message || ("code" in cause ? String(cause.code) : cause.name);
  return `${error.message}: ${reason}`;
}

/** The gateway accepts up to 128 printable ASCII characters; anything else is refused here. */
function checkClientRequestId(value: string): void {
  if (value.length < 1 || value.length > MAX_CLIENT_REQUEST_ID_LENGTH) {
    throw new RangeError(
      `${HEADER_CLIENT_REQUEST_ID} must have 1 to ${MAX_CLIENT_REQUEST_ID_LENGTH} characters.`,
    );
  }
  if (!/^[!-~]+$/.test(value)) {
    throw new RangeError(
      `${HEADER_CLIENT_REQUEST_ID} must contain printable ASCII characters only.`,
    );
  }
}
