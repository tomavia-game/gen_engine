import { describe, expect, it } from "vitest";
import type { LambdaFunctionURLEvent } from "aws-lambda";
import { eventToRequest, responseToResult } from "./convert";

function event(over: Partial<LambdaFunctionURLEvent> & { method?: string } = {}): LambdaFunctionURLEvent {
  const { method = "GET", ...rest } = over;
  return {
    version: "2.0",
    routeKey: "$default",
    rawPath: "/api/games",
    rawQueryString: "limit=3",
    headers: { host: "abc.lambda-url.us-east-1.on.aws", "content-type": "application/json" },
    isBase64Encoded: false,
    requestContext: {
      accountId: "anonymous",
      apiId: "abc",
      domainName: "abc.lambda-url.us-east-1.on.aws",
      domainPrefix: "abc",
      http: { method, path: "/api/games", protocol: "HTTP/1.1", sourceIp: "198.51.100.9", userAgent: "test" },
      requestId: "r",
      routeKey: "$default",
      stage: "$default",
      time: "",
      timeEpoch: 0,
    },
    ...rest,
  } as LambdaFunctionURLEvent;
}

describe("function URL conversion", () => {
  it("builds a Request with path, query, headers and a base64 body", async () => {
    const r = eventToRequest(
      event({ method: "POST", rawPath: "/api/jobs", rawQueryString: "", body: Buffer.from('{"prompt":"hi"}').toString("base64"), isBase64Encoded: true }),
    );
    expect(r.method).toBe("POST");
    expect(r.url).toBe("https://abc.lambda-url.us-east-1.on.aws/api/jobs");
    expect(r.headers.get("content-type")).toBe("application/json");
    expect(await r.json()).toEqual({ prompt: "hi" });
    expect(eventToRequest(event()).url).toBe("https://abc.lambda-url.us-east-1.on.aws/api/games?limit=3");
  });

  it("returns text bodies as-is and binary bodies as base64", async () => {
    const text = await responseToResult(new Response('{"ok":true}', { status: 201, headers: { "content-type": "application/json" } }));
    expect(text).toMatchObject({ statusCode: 201, body: '{"ok":true}', isBase64Encoded: false });
    const bin = await responseToResult(new Response(new Uint8Array([1, 2, 3]), { headers: { "content-type": "image/png" } }));
    expect(bin).toMatchObject({ body: "AQID", isBase64Encoded: true });
  });
});
