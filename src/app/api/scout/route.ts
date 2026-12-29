import { reply, withPhoto } from "../../../server/photo.ts";
import { readBrief, requestScout } from "../../../server/scout.ts";

export async function POST(request: Request) {
  const brief = readBrief(request.headers.get("x-frame-brief"));
  if (!brief) return reply(400);
  return withPhoto(request, (config, jpeg) => requestScout(config, jpeg, brief, request.signal));
}
