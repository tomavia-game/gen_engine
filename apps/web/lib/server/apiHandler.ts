/**
 * The in-process API handler, used when no API_ORIGIN is configured
 * (local development) and by server components that need data.
 *
 * To drop the mock, delete the line marked MOCK below (and its import).
 */
import * as server from "@gen/server";
import { handleMockApi } from "../mockApi";

type Handler = (request: Request) => Promise<Response>;

export const MOCK_API = process.env.NEXT_PUBLIC_MOCK_API === "1";

/**
 * `handleApi` lands with the server branch. Until then the namespace import
 * keeps this module compiling, and requests get a clear 503 instead of a crash.
 */
const realHandler = (server as unknown as { handleApi?: Handler }).handleApi;

export const handleApi: Handler = async (request) => {
  if (MOCK_API) return handleMockApi(request); // MOCK
  if (realHandler) return realHandler(request);
  return new Response(
    JSON.stringify({ error: "The game server isn't connected yet. Set API_ORIGIN or run with NEXT_PUBLIC_MOCK_API=1." }),
    { status: 503, headers: { "content-type": "application/json" } },
  );
};
