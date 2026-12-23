import type { LambdaFunctionURLEvent, LambdaFunctionURLResult } from "aws-lambda";
import { handleApi } from "../index";
import { eventToRequest, responseToResult } from "./convert";

export async function handler(event: LambdaFunctionURLEvent): Promise<LambdaFunctionURLResult> {
  let request: Request;
  try {
    request = eventToRequest(event);
  } catch (err) {
    console.error("[gen/server] bad function URL event", err);
    return { statusCode: 400, headers: { "content-type": "application/json" }, body: JSON.stringify({ error: "Bad request.", code: "bad_request" }) };
  }
  const res = await handleApi(request, { clientIp: event.requestContext.http.sourceIp });
  return responseToResult(res);
}
