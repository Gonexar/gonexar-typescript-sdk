import type { GonexarConfig } from "../config.js";
import { HttpLogLevel } from "../http-log-level.js";
import { HEADER_API_KEY } from "./api-key.js";

/** Logs the SDK's HTTP traffic. The `X-API-KEY` header is always redacted. */
export class HttpLogging {
  readonly #log: (line: string) => void;
  readonly #lines: boolean;
  readonly #headers: boolean;
  readonly #body: boolean;

  constructor(config: GonexarConfig) {
    const level = config.httpLogLevel;
    this.#log = config.httpLogger;
    this.#lines = level !== HttpLogLevel.NONE;
    this.#headers = level === HttpLogLevel.HEADERS || level === HttpLogLevel.BODY;
    this.#body = level === HttpLogLevel.BODY;
  }

  request(method: string, url: string, headers: Headers, body: string): void {
    this.#write(`--> ${method} ${url}`, headers, body);
  }

  response(status: number, url: string, headers: Headers, body: string): void {
    this.#write(`<-- ${status} ${url}`, headers, body);
  }

  #write(line: string, headers: Headers, body: string): void {
    if (this.#lines) this.#log(line);
    if (this.#headers) {
      headers.forEach((value, name) => {
        this.#log(`${name}: ${name === HEADER_API_KEY.toLowerCase() ? "██" : value}`);
      });
    }
    if (this.#body) this.#log(body);
  }
}
