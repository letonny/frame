import { withPhoto } from "../../../server/photo.ts";
import { requestReview } from "../../../server/vision.ts";

export async function POST(request: Request) {
  return withPhoto(request, (config, jpeg) => requestReview(config, jpeg, request.signal));
}
