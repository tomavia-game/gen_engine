import * as server from "@gen/server";
import { handleMockApi } from "../mockApi";

type Handler = (request: Request) => Promise<Response>;

export const MOCK_API = process.env.NEXT_PUBLIC_MOCK_API === "1";

const realHandler = (server as unknown as { handleApi?: Handler }).handleApi;

export const handleApi: Handler = async (request) => {
  if (MOCK_API) return handleMockApi(request);
  if (realHandler) return realHandler(request);
  return new Response(
    JSON.stringify({ error: "The game server isn't connected yet. Set API_ORIGIN or run with NEXT_PUBLIC_MOCK_API=1." }),
    { status: 503, headers: { "content-type": "application/json" } },
  );
};
