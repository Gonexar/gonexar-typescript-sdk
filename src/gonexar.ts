import type { GonexarConfig } from "./config.js";
import { GatewayClient } from "./internal/gateway-client.js";
import type { AnalysisRequest } from "./request/analysis-request.js";
import type { AnalysisResult } from "./result/analysis-result.js";

class GonexarSdk {
  #state: { config: GonexarConfig; gateway: GatewayClient } | null = null;

  /** Whether {@link initialize} has been called. */
  get isInitialized(): boolean {
    return this.#state !== null;
  }

  /** The configuration given to {@link initialize}. */
  get config(): GonexarConfig {
    return this.#requireState().config;
  }

  /**
   * Initialize the SDK.
   *
   * Nothing is sent to the API here: an invalid API key surfaces as `InvalidApiKeyError` on the
   * first request. Calling it again replaces the configuration for the calls made after it.
   */
  initialize(config: GonexarConfig): void {
    this.#state = { config, gateway: new GatewayClient(config) };
  }

  /**
   * Run `request` once on the API and return its raw result.
   *
   * Read the result with `OperationResult.interpret`. Every failure rejects the promise:
   *
   * - `GonexarError`: rejected key, plan restriction, invalid request, rate limit, server or
   *   network failure, or an answer the SDK cannot read;
   * - `RangeError`: `clientRequestId` is not accepted by the API;
   * - `Error`: {@link initialize} was not called.
   *
   * @param clientRequestId Sent as `X-Client-Request-Id` to correlate this call in the client's
   *   logs and usage reports: 1 to 128 printable ASCII characters, no spaces.
   */
  async analyze(request: AnalysisRequest, clientRequestId?: string): Promise<AnalysisResult> {
    return this.#requireState().gateway.analyze(request, clientRequestId);
  }

  #requireState() {
    if (this.#state === null) {
      throw new Error("Gonexar not initialized. Call Gonexar.initialize() first.");
    }
    return this.#state;
  }
}

/**
 * The SDK's single entry point.
 *
 * Call `initialize` once, when the application starts, then use `analyze`. The SDK talks only to
 * the Gonexar API and never decides what to ask: the client builds every `AnalysisRequest`.
 */
export const Gonexar = new GonexarSdk();
