import { reply, withPhoto } from "../../../server/photo.ts";
import { readPortraitBrief, requestPortrait } from "../../../server/portrait.ts";

export async function POST(request: Request) {
  const brief = readPortraitBrief(request.headers.get("x-frame-brief"));
  if (!brief) return reply(400);
  return withPhoto(request, (config, jpeg) => requestPortrait(config, jpeg, brief, request.signal));
}
