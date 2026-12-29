import assert from "node:assert/strict";
import test from "node:test";
import sharp from "sharp";
import { POST } from "../src/app/api/scout/route.ts";
import { focalText, gearText, parseLens, type Brief } from "../src/lib/brief.ts";
import { fitToLens, scoutSchema, type Scout, type Shot } from "../src/lib/scout.ts";
import { readBrief, scoutInstructions } from "../src/server/scout.ts";

const open: Brief = { styles: [], camera: null, lens: null };
const geared: Brief = { styles: ["street", "architecture"], camera: "Sony α7 IV", lens: { min: 24, max: 70 } };
const encode = (brief: unknown) => encodeURIComponent(JSON.stringify(brief));

const shot = (title: string, extra: Partial<Shot> = {}): Shot => ({
  title,
  style: "street",
  idea: "Use the archway as a frame for a passerby.",
  basedOn: [1],
  position: "Stand closer to the left wall.",
  angle: "Hold the camera low and level.",
  placement: "Keep the subject in the right third.",
  framing: "Exclude the bright sign.",
  light: "Let the shaded wall fall dark.",
  verify: "Check that the path is open to the public.",
  area: { x1: 0.1, y1: 0.2, x2: 0.5, y2: 0.9 },
  ...extra,
});
const scout: Scout = {
  scene: {
    summary: "A stone archway opens onto a paved lane.",
    light: { observed: "Hard shadows cross the paving.", inferred: "This suggests direct sun." },
  },
  features: [
    { kind: "architecture", label: "Archway", observed: "A rounded stone arch.", potential: "It may work as a frame.",
      area: { x1: 0.1, y1: 0.1, x2: 0.6, y2: 0.9 } },
    { kind: "texture", label: "Paving", observed: "Uneven cobbles.", potential: "Low light may reveal relief.",
      area: { x1: 0, y1: 0.8, x2: 1, y2: 1 } },
  ],
  shots: [shot("Arch frame"), shot("Cobbles up close", { basedOn: [2] }), shot("Shadow lines", { basedOn: [1, 2] })],
  unknowns: ["What lies behind the camera."],
};
const settings = { aperture: "f/4 to f/5.6", shutter: "1/250 s or faster", iso: "Auto, capped to taste", reason: "Favor shutter speed for a walking subject." };
const withSettings = (focal: { min: number; max: number } | null): Scout =>
  ({ ...scout, shots: scout.shots.map(s => ({ ...s, settings: { ...settings, focal } })) });

test("scouts need 3-5 distinct shots tied to listed features and usable areas", () => {
  const schema = scoutSchema(open);
  assert.deepEqual(schema.parse(scout), scout);
  const [a, b, c] = scout.shots;
  const accepts = (change: object) => schema.safeParse({ ...scout, ...change }).success;
  assert.ok(accepts({ shots: [a, b, c, shot("Fourth"), shot("Fifth")] }));
  for (const shots of [
    [a, b], [a, b, c, shot("4"), shot("5"), shot("6")], [a, b, shot("ARCH FRAME")],
    [a, b, shot("Unlisted", { basedOn: [3] })], [a, b, shot("Zero", { basedOn: [0] })],
    [a, b, shot("Ungrounded", { basedOn: [] })], [a, b, shot("Repeated", { basedOn: [1, 1] })],
    [a, b, shot("Outside", { area: { x1: 0.5, y1: 0, x2: 1.1, y2: 1 } })],
    [a, b, shot("Reversed", { area: { x1: 0.5, y1: 0, x2: 0.4, y2: 1 } })],
    [a, b, shot("Sliver", { area: { x1: 0.5, y1: 0, x2: 0.505, y2: 1 } })],
  ]) assert.equal(accepts({ shots }), false);
  assert.equal(accepts({ unknowns: [] }), false);
  assert.equal(accepts({ features: [{ ...scout.features[0], observed: undefined }, scout.features[1]] }), false);
  assert.equal(accepts({ extra: true }), false);
});

test("claimed distances and light readings are rejected without blocking focal lengths or counts", () => {
  const schema = scoutSchema(open);
  const accepts = (position: string) =>
    schema.safeParse({ ...scout, shots: [...scout.shots.slice(1), shot("Test", { position })] }).success;
  for (const text of ["Stand 3 m from the arch.", "Step back 10 feet.", "Move 2.5 meters left.", "Crouch 50cm up.",
    "A 6-foot gap.", "The wall reads 400 lux.", "Set 5600K."]) assert.equal(accepts(text), false, text);
  for (const text of ["Frame it near 35 mm.", "Use the 2 more distant arches.", "Stand at the 3 main steps.",
    "Try a 4:5 frame."]) assert.ok(accepts(text), text);
});

test("the brief limits styles and decides whether settings are allowed", () => {
  assert.equal(scoutSchema(geared).safeParse(scout).success, false, "gear requires settings");
  assert.ok(scoutSchema(geared).safeParse(withSettings({ min: 24, max: 35 })).success);
  assert.ok(scoutSchema(geared).safeParse(withSettings(null)).success);
  assert.equal(scoutSchema(open).safeParse(withSettings(null)).success, false, "no gear, no settings");
  assert.equal(scoutSchema({ ...open, styles: ["landscape"] }).safeParse(scout).success, false);
  const cameraOnly = { ...open, camera: "Leica Q3" };
  assert.equal(scoutSchema(cameraOnly).safeParse(withSettings(null)).success, false, "no lens, no focal length");
  assert.ok(scoutSchema(cameraOnly).safeParse({ ...scout, shots: scout.shots.map(s => ({ ...s, settings })) }).success);

  assert.doesNotMatch(scoutInstructions(open), /settings/);
  assert.match(scoutInstructions(geared), /starting points.*never guarantees/);
  assert.match(scoutInstructions(geared), /"enum":\["street","architecture"\]/);
});

test("focal lengths outside the photographer's lens are withheld", () => {
  const fitted = (min: number, max: number) => fitToLens(withSettings({ min, max }), geared).shots[0].settings!;
  assert.deepEqual(fitted(24, 70).focal, { min: 24, max: 70 });
  assert.deepEqual(fitted(50, 85), { ...settings, focal: null });
  assert.equal(fitted(16, 24).focal, null);
  assert.equal(fitToLens(scout, open), scout);
});

test("lens fields accept zooms and primes and reject unusable ranges", () => {
  assert.equal(parseLens("", " "), null);
  assert.deepEqual(parseLens("24", "70"), { min: 24, max: 70 });
  assert.deepEqual(parseLens("35mm", ""), { min: 35, max: 35 });
  assert.deepEqual(parseLens("", "50"), { min: 50, max: 50 });
  assert.deepEqual(parseLens("6,8", "24"), { min: 6.8, max: 24 });
  for (const [from, to] of [["70", "24"], ["0", "50"], ["24", "9000"], ["wide", "70"], ["-24", "70"], ["1e2", ""]]) {
    assert.equal(parseLens(from, to), "invalid");
  }
  assert.equal(focalText({ min: 35, max: 35 }), "35 mm");
  assert.equal(gearText(geared), "Sony α7 IV · 24–70 mm");
  assert.equal(gearText(open), "");
});

test("briefs are bounded and validated on the server", () => {
  assert.deepEqual(readBrief(encode(open)), open);
  assert.deepEqual(readBrief(encode(geared)), geared);
  for (const header of [null, "", "%", "null", "{}", "x".repeat(2001), encode({ ...open, extra: 1 }),
    encode({ ...open, styles: ["wedding"] }), encode({ ...open, styles: ["street", "street"] }),
    encode({ ...open, camera: "" }), encode({ ...open, camera: "x".repeat(61) }), encode({ ...open, camera: "A\nB" }),
    encode({ ...open, lens: { min: 70, max: 24 } }), encode({ ...open, lens: { min: 24 } }),
  ]) assert.equal(readBrief(header), null, String(header));
});

test("scout endpoint shares consent and image checks and hides provider failures", async t => {
  const env = process.env;
  process.env = { ...env, FRAME_AI_API_KEY: "fake-key", FRAME_AI_MODEL: "test-vision",
    FRAME_AI_ENDPOINT: "https://vision.example/v1/chat/completions" };
  t.after(() => { process.env = env; });
  let content = JSON.stringify(withSettings({ min: 50, max: 85 }));
  let sent: RequestInit | undefined;
  const provider = t.mock.method(globalThis, "fetch", async (_url: URL, init: RequestInit) => {
    sent = init;
    if (content === "unavailable") throw new Error("sensitive details");
    return Response.json({ choices: [{ message: { content } }] });
  });
  const jpeg = await sharp({ create: { width: 10, height: 8, channels: 3, background: "#fff" } })
    .withMetadata().jpeg().toBuffer();
  const send = (headers = {}) => POST(new Request("http://localhost/api/scout", {
    method: "POST", body: new Uint8Array(jpeg),
    headers: { "Content-Type": "image/jpeg", "X-Frame-Consent": "yes", "X-Frame-Provider": "vision.example",
      "X-Frame-Brief": encode(geared), ...headers },
  }));
  assert.equal((await send({ "X-Frame-Brief": "" })).status, 400);
  assert.equal((await send({ "X-Frame-Consent": "" })).status, 403);
  assert.equal((await send({ "Sec-Fetch-Site": "cross-site" })).status, 403);
  assert.equal((await send({ "X-Frame-Provider": "previous.example" })).status, 409);
  assert.equal((await send({ "Content-Type": "image/png" })).status, 415);
  assert.equal(provider.mock.callCount(), 0);

  const result = await send();
  assert.equal(result.status, 200);
  assert.match(result.headers.get("cache-control")!, /no-store/);
  assert.deepEqual(await result.json(), withSettings(null), "out-of-range focal lengths never reach the browser");
  const [system, user] = JSON.parse(String(sent?.body)).messages;
  assert.match(system.content, /location scout/);
  assert.match(user.content[0].text, /"camera":"Sony α7 IV","lensRangeMm":\{"min":24,"max":70\}/);
  assert.match(user.content[1].image_url.url, /^data:image\/jpeg;base64,/);
  for (content of ["unavailable", "malformed", JSON.stringify(scout)]) {
    const failure = await send();
    assert.equal(failure.status, 502);
    assert.equal(await failure.json(), null);
  }
});
