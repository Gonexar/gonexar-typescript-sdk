import { HttpLogLevel } from "./http-log-level.js";

/** Longest delay a JavaScript timer accepts; anything above it would fire at once. */
const MAX_TIMEOUT_MS = 2 ** 31 - 1;

export interface GonexarConfigOptions {
  /** The client's API key, sent as `X-API-KEY`. Must not be blank. */
  apiKey: string;
  /** Longest wait for a whole call, from connecting to the last byte. Default: 15000. */
  timeoutMs?: number;
  /** How much HTTP traffic is logged. The API key is always redacted. Default: `NONE`. */
  httpLogLevel?: HttpLogLevel;
  /** Receives each log line. Default: `console.info`. */
  httpLogger?: (line: string) => void;
}

/**
 * Everything the client chooses when it initializes the SDK.
 *
 * The API address is fixed inside the SDK (`https://api.gonexar.com/v1/`) and is not part of this
 * configuration: the SDK only talks to the Gonexar API.
 */
export class GonexarConfig {
  // Private, so console.log and JSON.stringify never show the key.
  readonly #apiKey: string;
  readonly timeoutMs: number;
  readonly httpLogLevel: HttpLogLevel;
  readonly httpLogger: (line: string) => void;

  /** @throws RangeError if the key, the timeout or the log level is not valid. */
  constructor(options: GonexarConfigOptions) {
    // An unset environment variable arrives here as undefined in JavaScript code.
    const apiKey: unknown = options.apiKey;
    if (typeof apiKey !== "string" || !apiKey.trim()) {
      throw new RangeError("Gonexar API key must not be blank.");
    }
    // A stray newline (a key read from a file) would only fail inside fetch, with the key in the
    // error message.
    if (!/^[!-~]+$/.test(apiKey)) {
      throw new RangeError(
        "Gonexar API key must contain printable ASCII characters only, without spaces or line " +
          "breaks.",
      );
    }
    const timeoutMs = options.timeoutMs ?? 15_000;
    if (!(Number.isInteger(timeoutMs) && timeoutMs > 0 && timeoutMs <= MAX_TIMEOUT_MS)) {
      throw new RangeError(
        `timeoutMs must be an integer from 1 to ${MAX_TIMEOUT_MS}, was ${timeoutMs}.`,
      );
    }
    const httpLogLevel = options.httpLogLevel ?? HttpLogLevel.NONE;
    if (!Object.hasOwn(HttpLogLevel, httpLogLevel)) {
      throw new RangeError(`Unknown httpLogLevel: ${httpLogLevel}.`);
    }

    this.#apiKey = apiKey;
    this.timeoutMs = timeoutMs;
    this.httpLogLevel = httpLogLevel;
    this.httpLogger =
      options.httpLogger ??
      ((line) => {
        console.info(line);
      });
  }

  get apiKey(): string {
    return this.#apiKey;
  }
}
