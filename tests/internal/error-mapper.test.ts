import { describe, expect, test } from "vitest";
import {
  GonexarError,
  InvalidApiKeyError,
  InvalidRequestError,
  PlanRestrictionError,
  RateLimitedError,
  ServerError,
} from "../../src/index.js";
import { mapError } from "../../src/internal/error-mapper.js";

describe("mapError", () => {
  test.each([
    [401, { code: "KEY-004", message: "m" }, InvalidApiKeyError, "KEY-004"],
    [403, { code: "KEY-002", message: "m" }, InvalidApiKeyError, "KEY-002"],
    [401, {}, InvalidApiKeyError, null],
    [403, { code: "BUS-102", message: "m" }, PlanRestrictionError, "BUS-102"],
    [403, { error: "PLAN_NOT_ACTIVE" }, PlanRestrictionError, "PLAN_NOT_ACTIVE"],
    [429, { error: "MONTHLY_LIMIT" }, PlanRestrictionError, "MONTHLY_LIMIT"],
    [429, {}, RateLimitedError, null],
    [400, { error: "INVALID_GEOMETRY" }, InvalidRequestError, "INVALID_GEOMETRY"],
    [404, {}, InvalidRequestError, null],
    [500, { error: "INTERNAL" }, ServerError, "INTERNAL"],
    [503, {}, ServerError, null],
  ])("%i %j", (httpStatus, envelope, expected, errorCode) => {
    const error = mapError(httpStatus, JSON.stringify(envelope));
    expect(error.constructor).toBe(expected);
    expect(error).toBeInstanceOf(GonexarError);
    expect(error.name).toBe(expected.name);
    expect(error).toMatchObject({ errorCode, httpStatus });
  });

  test.each(["", "<html>", "[]", "null"])("unreadable body %j still maps by status", (body) => {
    const error = mapError(502, body);
    expect(error).toBeInstanceOf(ServerError);
    expect(error.message).toBe("HTTP 502");
  });

  test("an invalid request lists the fields", () => {
    const body = { error: "INVALID_INPUT", message: "Bad input", fields: ["geometry", 1] };
    const error = mapError(400, JSON.stringify(body));
    expect(error.message).toBe("Bad input");
    expect(error).toMatchObject({ fields: ["geometry"] });
  });

  test.each([
    ["30", 30],
    [" 0 ", 0],
    [null, null],
    ["-1", null],
    ["1.5", null],
    ["²", null],
    ["Wed, 21 Oct 2026 07:28:00 GMT", null],
  ])("Retry-After %j", (header, retryAfterSeconds) => {
    expect(mapError(429, "", header)).toMatchObject({ retryAfterSeconds });
  });

  test("errors a client creates in its tests need only the message", () => {
    expect(new RateLimitedError("m")).toMatchObject({ retryAfterSeconds: null, errorCode: null });
    expect(new InvalidRequestError("m")).toMatchObject({ fields: [], httpStatus: null });
    expect(String(new ServerError("m"))).toBe("ServerError: m");
    expect(new GonexarError("m").name).toBe("GonexarError");
  });
});
