import { InterpretationError } from "../error/gonexar-error.js";
import { AnalysisResult, OperationResult } from "../result/analysis-result.js";
import { isObject } from "./json-read.js";

/**
 * Read the envelope `{results: [{operation, value, enrichments}]}` and nothing deeper.
 *
 * `value` stays raw until an interpreter reads it.
 */
export function parseResponse(
  body: string,
  requestId: string | null,
  clientRequestId: string | null,
): AnalysisResult {
  let root: unknown;
  try {
    root = JSON.parse(body);
  } catch (error) {
    throw new InterpretationError("The gateway answer is not JSON.", { cause: error });
  }
  const results = isObject(root) ? root["results"] : null;
  if (!Array.isArray(results)) {
    throw new InterpretationError("The gateway answer has no results list.");
  }
  return new AnalysisResult(
    requestId,
    clientRequestId,
    results.map((item, index) => operationResult(index, item)),
  );
}

function operationResult(index: number, item: unknown): OperationResult {
  if (!isObject(item)) throw new InterpretationError(`Result ${index} is not an object.`);
  const { operation, value, enrichments } = item;
  if (typeof operation !== "string") {
    throw new InterpretationError(`Result ${index} has no operation name.`);
  }
  if (value === undefined) {
    throw new InterpretationError(`Result ${index} (${operation}) has no value.`);
  }
  if (enrichments !== undefined && enrichments !== null && !isObject(enrichments)) {
    throw new InterpretationError(`Result ${index} (${operation}) enrichments is not an object.`);
  }
  return new OperationResult(operation, value, enrichments ?? {});
}
