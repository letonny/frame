import assert from "node:assert/strict";
import test from "node:test";
import {
  drag, fromSuggestion, geometry, original, oriented, ratios, rotate, sameFrame, setRatio,
  type Edit, type Tip,
} from "../src/lib/studio.ts";

const source = { width: 4000, height: 3000 };
const tip: Tip = {
  change: "Trim the edges", why: "Remove distractions", how: "Crop at the guide",
  overlay: { kind: "crop", x1: 0.125, y1: 0.25, x2: 0.75, y2: 0.875 },
};
const suggested = fromSuggestion(tip);
const close = (a: number, b: number) => assert.ok(Math.abs(a - b) < 1e-9, a + " vs " + b);

function bounded({ crop: { x, y, w, h } }: Edit) {
  assert.ok(x >= -1e-10 && y >= -1e-10 && w > 0 && h > 0);
  assert.ok(x + w <= 1 + 1e-10 && y + h <= 1 + 1e-10);
}

test("only crop overlays initialize recommendations, using original image coordinates", () => {
  assert.equal(original.suggestion, undefined);
  assert.deepEqual(geometry(source, original).output, source);
  assert.deepEqual(suggested.crop, { x: 0.125, y: 0.25, w: 0.625, h: 0.625 });
  assert.deepEqual(geometry(source, suggested).output, { width: 2500, height: 1875 });
  for (const kind of ["line", "region"] as const) {
    assert.throws(() => fromSuggestion({ ...tip, overlay: { ...tip.overlay, kind } }));
  }
});

test("moving clamps to edges, free resizing anchors opposite corner", () => {
  const moved = drag(suggested, "move", 2, -2, source);
  assert.deepEqual(moved.crop, { x: 0.375, y: 0, w: 0.625, h: 0.625 });
  const resized = drag(suggested, "nw", -0.125, 0.125, source);
  assert.deepEqual(resized.crop, { x: 0, y: 0.375, w: 0.75, h: 0.5 });
  assert.ok(!sameFrame(resized, suggested));
  assert.ok(sameFrame(suggested, fromSuggestion(tip)));
});

test("all aspect presets survive extreme corner drags on landscape and portrait images", () => {
  for (const size of [source, oriented(source, 1)]) {
    for (const ratio of ratios) {
      const edit = setRatio(suggested, ratio, size);
      bounded(edit);
      for (const handle of ["nw", "ne", "sw", "se"] as const) {
        for (const dx of [-2, 0, 2]) for (const dy of [-2, 0, 2]) {
          const result = drag(edit, handle, dx, dy, size);
          bounded(result);
          const { x, y, w, h } = result.crop;
          close(handle.endsWith("w") ? x + w : x, edit.crop.x + (handle.endsWith("w") ? edit.crop.w : 0));
          close(handle.startsWith("n") ? y + h : y, edit.crop.y + (handle.startsWith("n") ? edit.crop.h : 0));
          if (ratio !== "Free") {
            const [a, b] = ratio.split(":").map(Number);
            close(w * size.width / (h * size.height), ratio === "Original" ? size.width / size.height : a / b);
          }
        }
      }
    }
  }
});

test("quarter turns preserve the selected area and rotate output dimensions", () => {
  const turned = rotate(suggested, 1);
  assert.deepEqual(turned.crop, { x: 0.125, y: 0.125, w: 0.625, h: 0.625 });
  assert.deepEqual(geometry(source, turned).output, { width: 1875, height: 2500 });
  assert.ok(sameFrame(rotate(turned, -1), suggested));
  assert.ok(sameFrame(rotate(rotate(rotate(turned, 1), 1), 1), suggested));
});

test("straightening keeps every output corner within the source without upsampling", () => {
  for (const turns of [0, 1, 2, 3]) for (const angle of [-15, -2.8, 0, 6.1, 15]) {
    const { width, height, rotation, zoom, output } = geometry(source, { ...original, turns, angle });
    assert.ok(output.width <= width && output.height <= height);
    const c = Math.cos(rotation), s = Math.sin(rotation);
    for (const x of [-width, width]) for (const y of [-height, height]) {
      assert.ok(Math.abs(x * c + y * s) / zoom <= source.width + 1e-8);
      assert.ok(Math.abs(y * c - x * s) / zoom <= source.height + 1e-8);
    }
  }
});
