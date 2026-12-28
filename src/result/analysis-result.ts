import { InterpretationError } from "../error/gonexar-error.js";
import type { JsonObject } from "../internal/json-read.js";

/** The API's answer to one request. */
export class AnalysisResult {
  /** The id the API gave this request (`X-Request-Id`). Quote it to support. */
  readonly requestId: string | null;
  /** The id the client sent (`X-Client-Request-Id`), as echoed back. */
  readonly clientRequestId: string | null;
  /** One entry per operation, in the order they were sent. */
  readonly results: readonly OperationResult[];

  constructor(
    requestId: string | null,
    clientRequestId: string | null,
    results: readonly OperationResult[],
  ) {
    this.requestId = requestId;
    this.clientRequestId = clientRequestId;
    this.results = results;
  }

  /** The first result of `operation`, or null if the request had no such operation. */
  resultOf(operation: string): OperationResult | null {
    return this.results.find((result) => result.operation === operation) ?? null;
  }
}

/**
 * One operation's answer, as the API sent it.
 *
 * `value` is kept raw so a field the API adds reaches the client without an SDK release;
 * {@link interpret} turns it into typed results.
 */
export class OperationResult {
  /** The operation's name, such as `CAR_REGULATORY_ASSESSMENT`. */
  readonly operation: string;
  /** The operation's own answer, as decoded JSON. */
  readonly value: unknown;
  /** Each requested enrichment by name, as decoded JSON. */
  readonly enrichments: JsonObject;

  constructor(operation: string, value: unknown, enrichments: JsonObject = {}) {
    this.operation = operation;
    this.value = value;
    this.enrichments = enrichments;
  }

  /**
   * Read this result with `interpreter`.
   *
   * @throws InterpretationError if the interpreter is for another operation or the value does not
   *   have the expected shape.
   */
  interpret<T>(interpreter: Interpreter<T>): T {
    if (interpreter.operation !== this.operation) {
      throw new InterpretationError(
        `Interpreter for ${interpreter.operation} cannot read a ${this.operation} result.`,
      );
    }
    return interpreter.interpret(this);
  }
}

/**
 * Reads an {@link OperationResult} of one operation into a typed model.
 *
 * The SDK ships one per supported analysis in `Interpreters`; a client can write its own for any
 * operation.
 */
export interface Interpreter<T> {
  /** The operation this interpreter reads, such as `CAR_REGULATORY_ASSESSMENT`. */
  readonly operation: string;
  interpret(result: OperationResult): T;
}
