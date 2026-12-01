import type { LambdaFunctionURLEvent, LambdaFunctionURLResult } from "aws-lambda";

/** Function URL event (payload format 2.0) to a web Request. */
export function eventToRequest(event: LambdaFunctionURLEvent): Request {
  const headers = new Headers();
  for (const [k, v] of Object.entries(event.headers ?? {})) if (v !== undefined) headers.set(k, v);
  if (event.cookies?.length) headers.set("cookie", event.cookies.join("; "));
  const host = headers.get("host") ?? event.requestContext.domainName ?? "localhost";
  const query = event.rawQueryString ? `?${event.rawQueryString}` : "";
  const method = event.requestContext.http.method;
  const hasBody = method !== "GET" && method !== "HEAD" && event.body !== undefined && event.body !== null;
  const body = hasBody ? (event.isBase64Encoded ? Buffer.from(event.body!, "base64") : event.body!) : undefined;
  return new Request(`https://${host}${event.rawPath}${query}`, { method, headers, body });
}

const TEXTUAL = /^(text\/|application\/(json|javascript|xml)|image\/svg)/;

/** Web Response to a function URL result. Binary bodies are base64-encoded. */
export async function responseToResult(res: Response): Promise<LambdaFunctionURLResult> {
  const headers: Record<string, string> = {};
  const cookies: string[] = [];
  res.headers.forEach((v, k) => {
    if (k === "set-cookie") cookies.push(v);
    else headers[k] = v;
  });
  const type = res.headers.get("content-type") ?? "";
  const buf = Buffer.from(await res.arrayBuffer());
  const textual = buf.length === 0 || TEXTUAL.test(type);
  return {
    statusCode: res.status,
    headers,
    ...(cookies.length ? { cookies } : {}),
    body: textual ? buf.toString("utf8") : buf.toString("base64"),
    isBase64Encoded: !textual,
  };
}
