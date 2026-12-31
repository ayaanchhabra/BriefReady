import { deepCheck } from "../apps/server/src/deepCheck.js";

const json = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "no-store" } });

export async function POST(request: Request) {
  // Other websites must not spend this project's free AI limit.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin && host && !origin.endsWith("//" + host)) return json(403, { error: "Deep Check only works on the BriefReady website." });
  if (Number(request.headers.get("content-length") ?? 0) > 100000) return json(413, { error: "The messages are too long for a Deep Check." });

  let body: unknown;
  try { body = await request.json(); } catch { return json(400, { error: "The request could not be read." }); }
  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
  const reply = await deepCheck(body, who, { key: process.env.GEMINI_API_KEY, model: process.env.GEMINI_MODEL });
  return json(reply.status, reply.body);
}
