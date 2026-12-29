import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { POST } from "../src/app/api/review/route.ts";
import { maxPhotoBytes, maxSide } from "../src/lib/guide.ts";
import { reviewSchema, type Review } from "../src/lib/review.ts";
import { visionConfig } from "../src/server/vision.ts";

const review: Review = {
  observations: {
    subject: "A tree fills the left third.",
    alignment: "The off-center placement works here.",
    framing: "No clear leading lines.",
    balance: "Open space on the right balances the tree.",
    background: "A bright patch draws attention at the bottom.",
    depth: "Sky separates the canopy.",
    light: "Direction is unclear.",
    viewpoint: "A lower position could isolate the branches.",
    crop: "Consider trimming the base.",
  },
  suggestions: [{
    change: "Trim the lower edge",
    why: "This removes the bright patch.",
    how: "Raise the lower crop edge to just below the trunk.",
    overlay: { kind: "crop", x1: 0, y1: 0, x2: 1, y2: 0.9 },
  }],
};

test("strict reviews require complete observations, actionable advice and usable geometry", () => {
  assert.deepEqual(reviewSchema.parse(review), review);
  const tip = review.suggestions[0];
  const check = (overlay: object) => reviewSchema.safeParse({
    ...review, suggestions: [{ ...tip, overlay: { ...tip.overlay, ...overlay } }],
  }).success;
  assert.ok(check({ kind: "line", x1: 1, x2: 0 }));
  assert.ok(check({ kind: "region", y2: 1 }));
  for (const invalid of [
    { x2: 1.01 }, { y1: -0.1 }, { x1: "0" }, { x1: NaN }, { y1: 1 },
    { kind: "region", x2: 0 }, { kind: "line", x2: 0, y2: 0 }, { kind: "script" }, { y2: 1 },
  ]) assert.equal(check(invalid), false);
  for (const invalid of [
    { extra: true }, { observations: { subject: "tree" } }, { suggestions: [] },
    { suggestions: Array(5).fill(tip) }, { suggestions: [{ ...tip, how: " " }] },
    { suggestions: [{ ...tip, why: "x".repeat(321) }] },
  ]) assert.throws(() => reviewSchema.parse({ ...review, ...invalid }));
});

test("AI is opt-in at deployment and remote endpoints require HTTPS", () => {
  assert.equal(visionConfig({}), null);
  assert.equal(visionConfig({ FRAME_AI_API_KEY: "test" })?.endpoint.host, "api.openai.com");
  for (const endpoint of ["bad", "http://example.org", "https://key@example.org", "https://example.org/?key=test"]) {
    assert.equal(visionConfig({ FRAME_AI_MODEL: "model", FRAME_AI_ENDPOINT: endpoint }), null);
  }
  assert.ok(visionConfig({ FRAME_AI_MODEL: "model", FRAME_AI_ENDPOINT: "http://localhost:8000/v1/chat/completions" }));
});

test("review endpoint enforces consent, validates images and handles provider failures privately", async t => {
  const env = process.env;
  process.env = { ...env, FRAME_AI_API_KEY: "fake-key", FRAME_AI_MODEL: "test-vision",
    FRAME_AI_ENDPOINT: "https://vision.example/v1/chat/completions" };
  t.after(() => { process.env = env; });
  let content = JSON.stringify(review);
  let sent: RequestInit | undefined;
  const provider = t.mock.method(globalThis, "fetch", async (_url: URL, init: RequestInit) => {
    sent = init;
    if (content === "unavailable") throw new Error("sensitive details");
    return Response.json({ choices: [{ message: { content } }] });
  });
  const jpeg = await sharp({ create: { width: 10, height: 8, channels: 3, background: "#fff" } })
    .withMetadata().jpeg().toBuffer();
  function send(headers = {}, body = jpeg) {
    return POST(new Request("http://localhost/api/review", {
      method: "POST", body: new Uint8Array(body),
      headers: { "Content-Type": "image/jpeg", "X-Frame-Consent": "yes", "X-Frame-Provider": "vision.example", ...headers },
    }));
  }
  assert.equal((await send({ "X-Frame-Consent": "" })).status, 403);
  assert.equal((await send({ "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await send({ "X-Frame-Provider": "previous.example" })).status, 409);
  assert.equal((await send({ "Content-Type": "text/plain" })).status, 415);
  assert.equal((await send({}, Buffer.alloc(maxPhotoBytes + 1))).status, 413);
  assert.equal((await send({}, jpeg.subarray(0, 8))).status, 400);
  const wide = await sharp(jpeg).resize(maxSide + 1, 10).toBuffer();
  assert.equal((await send({}, wide)).status, 415);
  assert.equal(provider.mock.callCount(), 0);

  const result = await send();
  assert.match(result.headers.get("cache-control")!, /no-store/);
  assert.deepEqual(await result.json(), review);
  assert.equal(provider.mock.callCount(), 1);
  assert.equal(sent?.redirect, "error");
  assert.equal(new Headers(sent?.headers).get("Authorization"), "Bearer fake-key");
  const payload = JSON.parse(String(sent?.body));
  assert.equal(payload.model, "test-vision");
  const url = payload.messages[1].content[1].image_url.url;
  assert.match(url, /^data:image\/jpeg;base64,/);
  assert.equal((await sharp(Buffer.from(url.split(",")[1], "base64")).metadata()).exif, undefined);
  for (content of ["unavailable", "malformed", '{"observations":{}}']) {
    const failure = await send();
    assert.equal(failure.status, 502);
    assert.equal(await failure.json(), null);
  }
  delete process.env.FRAME_AI_ENDPOINT;
  delete process.env.FRAME_AI_API_KEY;
  assert.equal((await send()).status, 503);
});
