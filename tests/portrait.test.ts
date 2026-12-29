import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { POST } from "../src/app/api/portrait/route.ts";
import { figures, type Figure, type PortraitBrief } from "../src/lib/poses.ts";
import { fitPortrait, judgesAppearance, portraitSchema, type Critique, type Plan, type Pose } from "../src/lib/portrait.ts";
import { portraitInstructions, readPortraitBrief } from "../src/server/portrait.ts";

const planBrief: PortraitBrief = { mode: "plan", styles: [], camera: null, lens: null, seed: null };
const reviewBrief: PortraitBrief = { ...planBrief, mode: "review" };
const geared: PortraitBrief = { ...planBrief, styles: ["editorial"], camera: "Canon R6", lens: { min: 24, max: 70 } };
const area = { x1: 0.2, y1: 0.2, x2: 0.5, y2: 0.95 };
const seed = { title: "Column light", idea: "Use the lit wall.", position: "Stay by the steps.", placement: "Left third.", area };
const encode = (brief: unknown) => encodeURIComponent(JSON.stringify(brief));

const pose = (title: string, extra: Partial<Pose> = {}): Pose => ({
  title, style: "editorial", idea: "Lean into the column for a calm line.", observed: "A stone column catches light.",
  diagram: "leaning",
  body: { hands: "Rest one hand on the column.", posture: "Keep a long spine.", gaze: "Look past the camera.",
    shoulders: "Turn them away from the wall.", weight: "Settle onto the back foot." },
  placement: "Place them in the left third.", position: "Stand by the steps.", angle: "Hold the camera at chest height.",
  framing: "Leave space on the right.", light: "Face them toward the bright side.", verify: "Check that access is allowed.",
  area, ...extra,
});
const poses = [pose("Lean"), pose("Walk", { diagram: "walking" }), pose("Sit", { diagram: "seated" })];
const light = { observed: "Hard shadows cross the wall.", inferred: "This suggests direct sun." };
const plan: Plan = { status: "plan", summary: "A stone colonnade beside steps.", light, poses, unknowns: ["What is behind the camera."] };
const part = { observed: "Visible at the side.", suggestion: "Give it something to do." };
const review: Critique = {
  ...plan, status: "review", strengths: ["The open space gives direction."],
  reading: { hands: { observed: null, suggestion: "Include the hands." }, posture: part, gaze: part, shoulders: part, weight: part },
  composition: [{ change: "Trim the top", why: "It is empty.", how: "Lower the top edge.", overlay: { kind: "crop", x1: 0, y1: 0.2, x2: 1, y2: 1 } }],
};
const settings = { aperture: "f/2.8", shutter: "1/250 s", iso: "Auto", reason: "Raise the shutter speed for movement." };

test("plans and reviews need 3-5 distinct poses with complete direction", () => {
  const schema = portraitSchema(planBrief);
  assert.deepEqual(schema.parse(plan), plan);
  const accepts = (change: object) => schema.safeParse({ ...plan, ...change }).success;
  const [a, b, c] = poses;
  assert.ok(accepts({ poses: [a, b, c, pose("4"), pose("5")] }));
  for (const list of [[a, b], [a, b, c, pose("4"), pose("5"), pose("6")], [a, b, pose("LEAN")],
    [a, b, { ...c, diagram: "backflip" }], [a, b, { ...c, landmarks: [] }],
    [a, b, { ...c, body: { ...c.body, gaze: undefined } }], [a, b, pose("Out", { area: { ...area, x2: 1.2 } })],
    [a, b, pose("Far", { position: "Stand 3 m away." })],
  ]) assert.equal(accepts({ poses: list }), false);
  assert.equal(accepts(review), false, "a plan cannot claim to have reviewed a person");
});

test("reviews can leave body parts unread or report that no person is visible", () => {
  const schema = portraitSchema(reviewBrief);
  assert.deepEqual(schema.parse(review), review);
  assert.ok(schema.safeParse({ status: "no-person", note: "Only a beach is visible." }).success);
  assert.equal(schema.safeParse(plan).success, false);
  assert.equal(schema.safeParse({ ...review, reading: { ...review.reading, hands: undefined } }).success, false);
  assert.equal(schema.safeParse({ ...review, composition: [] }).success, false);
});

test("commentary on looks is rejected but photographic language is not", () => {
  for (const text of ["This angle is slimming.", "An attractive person stands left.", "They have a beautiful smile.",
    "It hides the double chin.", "They look younger here."]) assert.ok(judgesAppearance(text), text);
  for (const text of ["Beautiful light crosses the wall.", "Shift the weight to the back foot.", "Try a pretty tight crop.",
    "Look toward the older building."]) assert.equal(judgesAppearance(text), false, text);
  const judged = [...poses.slice(1), pose("Judged", { idea: "Show how handsome they are." })];
  assert.equal(portraitSchema(planBrief).safeParse({ ...plan, poses: judged }).success, false);
  const [change] = review.composition;
  assert.equal(portraitSchema(reviewBrief).safeParse(
    { ...review, composition: [{ ...change, why: "It is slimming." }] }).success, false);
});

test("gear and style choices shape poses, and unreachable focal lengths are withheld", () => {
  const lit = (min: number, max: number): Plan =>
    ({ ...plan, poses: poses.map(p => ({ ...p, settings: { ...settings, focal: { min, max } } })) });
  const schema = portraitSchema(geared);
  assert.ok(schema.safeParse(lit(50, 70)).success);
  assert.equal(schema.safeParse(plan).success, false);
  assert.equal(portraitSchema(planBrief).safeParse(lit(50, 70)).success, false);
  assert.equal(portraitSchema({ ...planBrief, styles: ["casual"] }).safeParse(plan).success, false);
  assert.deepEqual((fitPortrait(lit(85, 85), geared) as Plan).poses[0].settings, { ...settings, focal: null });
  assert.deepEqual(fitPortrait(lit(50, 70), geared), lit(50, 70));
});

test("briefs accept a Scout shot only for plans", () => {
  assert.deepEqual(readPortraitBrief(encode({ ...geared, seed })), { ...geared, seed });
  assert.deepEqual(readPortraitBrief(encode(reviewBrief)), reviewBrief);
  for (const brief of [{ ...reviewBrief, seed }, { ...planBrief, mode: "live" }, { ...planBrief, styles: ["glamour"] },
    { ...planBrief, seed: { ...seed, area: { ...area, x1: 0.9 } } }, { ...planBrief, seed: { ...seed, extra: 1 } }, {}]) {
    assert.equal(readPortraitBrief(encode(brief)), null);
  }
  const long = "é".repeat(320);
  assert.ok(readPortraitBrief(encode({ ...planBrief, seed: { ...seed, idea: long, position: long, placement: long } })));
  assert.equal(readPortraitBrief("x".repeat(10_001)), null);
});

test("pose drawings are complete and stay inside their view", () => {
  for (const [id, figure] of Object.entries(figures) as [string, Figure][]) {
    const [x, y, width, height] = figure.view;
    assert.ok(figure.legs || figure.waist, id);
    const points = [figure.head, ...(figure.legs ?? []).flat(), ...(figure.legs ? figure.arms.flat() : [])];
    for (const [px, py] of points) assert.ok(px >= x && px <= x + width && py >= y && py <= y + height, id);
    assert.ok(portraitInstructions(planBrief).includes(id + ": " + figure.about));
  }
});

test("portrait endpoint shares consent checks, forwards the Scout shot and hides failures", async t => {
  const env = process.env;
  process.env = { ...env, FRAME_AI_API_KEY: "fake-key", FRAME_AI_MODEL: "test-vision",
    FRAME_AI_ENDPOINT: "https://vision.example/v1/chat/completions" };
  t.after(() => { process.env = env; });
  let content = JSON.stringify(plan);
  let sent: RequestInit | undefined;
  const provider = t.mock.method(globalThis, "fetch", async (_url: URL, init: RequestInit) => {
    sent = init;
    return Response.json({ choices: [{ message: { content } }] });
  });
  const jpeg = await sharp({ create: { width: 10, height: 8, channels: 3, background: "#fff" } }).jpeg().toBuffer();
  const send = (brief: unknown, headers = {}) => POST(new Request("http://localhost/api/portrait", {
    method: "POST", body: new Uint8Array(jpeg),
    headers: { "Content-Type": "image/jpeg", "X-Frame-Consent": "yes", "X-Frame-Provider": "vision.example",
      "X-Frame-Brief": encode(brief), ...headers },
  }));
  assert.equal((await send({})).status, 400);
  assert.equal((await send(planBrief, { "X-Frame-Consent": "" })).status, 403);
  assert.equal((await send(planBrief, { "X-Frame-Provider": "previous.example" })).status, 409);
  assert.equal(provider.mock.callCount(), 0);

  const result = await send({ ...planBrief, seed });
  assert.deepEqual(await result.json(), plan);
  assert.match(result.headers.get("cache-control")!, /no-store/);
  const [system, user] = JSON.parse(String(sent?.body)).messages;
  assert.match(system.content, /never describe them as present/);
  assert.match(user.content[0].text, /"scoutShot":\{"title":"Column light"/);
  const mismatched = await send(reviewBrief);
  assert.equal(mismatched.status, 502);
  assert.equal(await mismatched.json(), null);
  content = JSON.stringify(review);
  assert.deepEqual(await (await send(reviewBrief)).json(), review);
  assert.match(JSON.parse(String(sent?.body)).messages[0].content, /reviewing a finished portrait/);
});
