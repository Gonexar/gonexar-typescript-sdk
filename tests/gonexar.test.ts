/** The SDK from the entry point down to a real HTTP server on localhost. */
import { once } from "node:events";
import { createServer, type IncomingHttpHeaders, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  AnalysisRequest,
  Gonexar,
  GonexarConfig,
  InterpretationError,
  Interpreters,
  InvalidApiKeyError,
  InvalidRequestError,
  NetworkError,
  OperationNames,
  Operations,
  RateLimitedError,
  VERSION,
} from "../src/index.js";
import { CONSERVATION_UNIT, carResponse, PROPERTY, PROPERTY_RINGS } from "./car-fixtures.js";

const REQUEST = new AnalysisRequest(Operations.carRegulatoryAssessment(PROPERTY));
const API = "https://api.gonexar.com";

let server: Server;
let answer: {
  status: number;
  headers: Record<string, string>;
  body: string;
  delayMs: number;
  /** Close the connection in the middle of the body. */
  cut: boolean;
};
let received: { url: string | undefined; headers: IncomingHttpHeaders; body: unknown }[];

beforeEach(async () => {
  received = [];
  answer = {
    status: 200,
    headers: {},
    body: JSON.stringify(carResponse(CONSERVATION_UNIT)),
    delayMs: 0,
    cut: false,
  };
  server = createServer((request, response) => {
    let body = "";
    request.on("data", (chunk) => (body += String(chunk)));
    request.on("end", () => {
      received.push({ url: request.url, headers: request.headers, body: JSON.parse(body) });
      setTimeout(() => {
        const headers = { ...answer.headers, "Content-Length": Buffer.byteLength(answer.body) };
        response.writeHead(answer.status, headers);
        if (answer.cut) {
          response.write(answer.body.slice(0, 5), () => response.destroy());
        } else {
          response.end(answer.body);
        }
      }, answer.delayMs);
    });
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  // The address of the API is fixed in the SDK, so the test sends what goes there to this server.
  const { port } = server.address() as AddressInfo;
  const realFetch = fetch;
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    expect(url).toBe(`${API}/v1/analysis`);
    return realFetch(url.replace(API, `http://127.0.0.1:${port}`), init);
  });
  Gonexar.initialize(new GonexarConfig({ apiKey: "test-key" }));
});

afterEach(() => {
  server.closeAllConnections();
  server.close();
});

async function failure(clientRequestId?: string): Promise<unknown> {
  return Gonexar.analyze(REQUEST, clientRequestId).then(
    () => expect.unreachable("the call should fail"),
    (error: unknown) => error,
  );
}

describe("Gonexar", () => {
  test("initialize keeps the configuration and can be repeated", () => {
    const [first, second] = ["first", "second"].map((apiKey) => new GonexarConfig({ apiKey }));
    Gonexar.initialize(first!);
    expect(Gonexar.isInitialized).toBe(true);
    expect(Gonexar.config).toBe(first);
    Gonexar.initialize(second!);
    expect(Gonexar.config).toBe(second);
  });

  test("analyze sends the documented request", async () => {
    await Gonexar.analyze(REQUEST, "car-42");

    expect(received).toHaveLength(1);
    const { url, headers, body } = received[0]!;
    expect(url).toBe("/v1/analysis");
    expect(headers).toMatchObject({
      "x-api-key": "test-key",
      "x-client-request-id": "car-42",
      "content-type": "application/json",
      "user-agent": `gonexar-typescript-sdk/${VERSION}`,
    });
    expect(body).toEqual({
      operations: [
        {
          name: "CAR_REGULATORY_ASSESSMENT",
          input: { geometry: `POLYGON${PROPERTY_RINGS}` },
          selection: { resource: "MULTI_RESOURCE" },
        },
      ],
    });
  });

  test("analyze returns a result the interpreter reads", async () => {
    answer.headers = { "X-Request-Id": "req-1", "X-Client-Request-Id": "car-42" };
    const result = await Gonexar.analyze(REQUEST, "car-42");

    expect(result.requestId).toBe("req-1");
    expect(result.clientRequestId).toBe("car-42");
    const car = result
      .resultOf(OperationNames.CAR_REGULATORY_ASSESSMENT)
      ?.interpret(Interpreters.CAR_REGULATORY_ASSESSMENT);
    expect(car?.matchCount).toBe(1);
    expect(car?.matches[0]?.resource.asConservationUnit()?.nomeUc).toBe("APA DA ORLA MARÍTIMA");
    expect(result.resultOf("OTHER")).toBeNull();
  });

  test("the client request id is kept when the API does not echo it", async () => {
    expect((await Gonexar.analyze(REQUEST, "car-42")).clientRequestId).toBe("car-42");
    expect((await Gonexar.analyze(REQUEST)).clientRequestId).toBeNull();
    expect(received[1]?.headers).not.toHaveProperty("x-client-request-id");
  });

  test.each(["", "a".repeat(129), "with space", "ação", "a\r\nb", "a\n"])(
    "client request id %j is refused before any request",
    async (clientRequestId) => {
      const error = await failure(clientRequestId);
      expect(error).toBeInstanceOf(RangeError);
      expect(String(error)).toContain("X-Client-Request-Id");
      expect(received).toEqual([]);
    },
  );

  test("a rejected key surfaces on the first request", async () => {
    answer.status = 401;
    answer.body = '{"code": "KEY-004", "message": "Invalid key"}';
    const error = await failure();
    expect(error).toBeInstanceOf(InvalidApiKeyError);
    expect(error).toMatchObject({ errorCode: "KEY-004", httpStatus: 401, message: "Invalid key" });
  });

  test("the Retry-After header reaches the error", async () => {
    answer.status = 429;
    answer.headers = { "Retry-After": "7" };
    const error = await failure();
    expect(error).toBeInstanceOf(RateLimitedError);
    expect(error).toMatchObject({ retryAfterSeconds: 7 });
  });

  test("an answer that is not JSON is an interpretation error", async () => {
    answer.body = "<html>";
    const error = await failure();
    expect(error).toBeInstanceOf(InterpretationError);
    expect((error as Error).cause).toBeInstanceOf(SyntaxError);
  });

  test("a timeout is a network error", async () => {
    answer.delayMs = 500;
    Gonexar.initialize(new GonexarConfig({ apiKey: "test-key", timeoutMs: 50 }));
    const error = await failure();
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).cause).toMatchObject({ name: "TimeoutError" });
  });

  test("an answer cut in the middle is a network error", async () => {
    answer.cut = true;
    expect(await failure()).toBeInstanceOf(NetworkError);
  });

  test("a refused connection is a network error that says why", async () => {
    server.closeAllConnections();
    server.close();
    await once(server, "close");
    const error = await failure();
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toContain("ECONNREFUSED");
  });

  test.each([
    [new TypeError("fetch failed", { cause: Object.assign(new Error(), { code: "E1" }) }), "E1"],
    [new TypeError("fetch failed", { cause: new RangeError() }), "RangeError"],
    ["not an Error", "not an Error"],
  ])("whatever fetch throws is a network error (%s)", async (thrown, message) => {
    vi.stubGlobal("fetch", () => Promise.reject(thrown as Error));
    const error = await failure();
    expect(error).toBeInstanceOf(NetworkError);
    expect((error as Error).message).toContain(message);
  });

  test("redirects are not followed", async () => {
    answer.status = 307;
    answer.headers = { Location: "/elsewhere" };
    answer.body = "";
    const error = await failure();
    expect(error).toBeInstanceOf(InvalidRequestError);
    expect(error).toMatchObject({ message: "HTTP 307" });
    expect(received).toHaveLength(1);
  });

  test("the version sent is the one of the package", () => {
    const project = JSON.parse(readFileSync("package.json", "utf8")) as { version: string };
    expect(VERSION).toBe(project.version);
  });
});
