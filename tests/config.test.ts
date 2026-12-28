import { inspect } from "node:util";
import { describe, expect, test, vi } from "vitest";
import { GonexarConfig, HttpLogLevel } from "../src/index.js";

describe("GonexarConfig", () => {
  test("defaults", () => {
    const config = new GonexarConfig({ apiKey: "key" });
    expect(config.apiKey).toBe("key");
    expect(config.timeoutMs).toBe(15_000);
    expect(config.httpLogLevel).toBe(HttpLogLevel.NONE);
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    config.httpLogger("line");
    expect(info).toHaveBeenCalledWith("line");
  });

  test.each(["", "   ", "\n", undefined])("blank key %j is refused", (apiKey) => {
    expect(() => new GonexarConfig({ apiKey: apiKey as string })).toThrow(/must not be blank/);
  });

  test.each(["secret\n", "sec ret", "sécret"])(
    "key %j, not a valid header, is refused without showing it",
    (apiKey) => {
      const create = () => new GonexarConfig({ apiKey });
      expect(create).toThrow(/printable ASCII/);
      expect(create).not.toThrow(apiKey.trim());
    },
  );

  test.each([0, -1, 1500.5, NaN, Infinity, 2 ** 31])("timeout %d is refused", (timeoutMs) => {
    expect(() => new GonexarConfig({ apiKey: "key", timeoutMs })).toThrow(/timeoutMs/);
  });

  test("unknown log level is refused", () => {
    const httpLogLevel = "DEBUG" as HttpLogLevel;
    expect(() => new GonexarConfig({ apiKey: "key", httpLogLevel })).toThrow(/httpLogLevel: DEBUG/);
  });

  test("printing the configuration never shows the key", () => {
    const config = new GonexarConfig({ apiKey: "secret-key" });
    expect(inspect(config, { showHidden: true })).not.toContain("secret-key");
    expect(JSON.stringify(config)).not.toContain("secret-key");
    expect(JSON.stringify({ ...config })).not.toContain("secret-key");
  });
});
