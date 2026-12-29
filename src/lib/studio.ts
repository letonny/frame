import type { Review } from "./review.ts";

export type Size = { width: number; height: number };
export type Rect = { x: number; y: number; w: number; h: number };
export type Handle = "nw" | "ne" | "sw" | "se" | "move";
export type Tip = Review["suggestions"][number];
export const ratios = ["Free", "Original", "1:1", "4:5", "3:2", "9:16", "16:9"] as const;
export type Ratio = typeof ratios[number];
export type Edit = {
  crop: Rect;
  ratio: Ratio;
  turns: number;
  angle: number;
  suggestion?: Tip;
};

export const full: Rect = { x: 0, y: 0, w: 1, h: 1 };
export const original: Edit = { crop: full, ratio: "Free", turns: 0, angle: 0 };

export function sameFrame(a: Edit, b: Edit) {
  return a.angle === b.angle && a.turns === b.turns &&
    (["x", "y", "w", "h"] as const).every(key => Math.abs(a.crop[key] - b.crop[key]) < 1e-10);
}

export function fromSuggestion(tip: Tip): Edit {
  const { kind, x1, y1, x2, y2 } = tip.overlay;
  if (kind !== "crop") throw new Error("Expected a crop suggestion");
  return { ...original, crop: { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }, suggestion: tip };
}

export function oriented(size: Size, turns: number): Size {
  return turns % 2 ? { width: size.height, height: size.width } : size;
}

export function rotate(edit: Edit, direction: 1 | -1): Edit {
  const { x, y, w, h } = edit.crop;
  const crop = direction === 1
    ? { x: 1 - y - h, y: x, w: h, h: w }
    : { x: y, y: 1 - x - w, w: h, h: w };
  const ratio = edit.ratio === "Original" || edit.ratio === "1:1" ? edit.ratio : "Free";
  return { ...edit, crop, ratio, turns: (edit.turns + direction + 4) % 4 };
}

const clamp = (n: number, low: number, high: number) => Math.max(low, Math.min(n, high));

// Convert a pixel aspect ratio to fractions of the oriented image.
function normalizedRatio(ratio: Ratio, size: Size) {
  if (ratio === "Free") return null;
  if (ratio === "Original") return 1;
  const [w, h] = ratio.split(":").map(Number);
  return w * size.height / (h * size.width);
}

export function setRatio(edit: Edit, ratio: Ratio, size: Size): Edit {
  const r = normalizedRatio(ratio, size);
  if (!r) return { ...edit, ratio };
  const { x, y, w, h } = edit.crop;
  // Keep the selected center and area where possible, shifting at the edges.
  const width = Math.min(1, r, Math.sqrt(w * h * r));
  const height = width / r;
  return { ...edit, ratio, crop: {
    x: clamp(x + (w - width) / 2, 0, 1 - width),
    y: clamp(y + (h - height) / 2, 0, 1 - height),
    w: width, h: height,
  } };
}

export function drag(edit: Edit, handle: Handle, dx: number, dy: number, size: Size): Edit {
  const { x, y, w, h } = edit.crop;
  if (handle === "move") {
    return { ...edit, crop: { x: clamp(x + dx, 0, 1 - w), y: clamp(y + dy, 0, 1 - h), w, h } };
  }
  const west = handle.endsWith("w"), north = handle.startsWith("n");
  const anchorX = west ? x + w : x, anchorY = north ? y + h : y;
  const maxW = west ? anchorX : 1 - anchorX, maxH = north ? anchorY : 1 - anchorY;
  const targetW = w + (west ? -dx : dx), targetH = h + (north ? -dy : dy);
  let width = clamp(targetW, Math.min(w, 0.04), maxW);
  let height = clamp(targetH, Math.min(h, 0.04), maxH);
  const r = normalizedRatio(edit.ratio, size);
  if (r) {
    // Project the pointer onto the locked diagonal in image pixels.
    const a = size.width ** 2, b = size.height ** 2;
    const projected = (targetW * r * a + targetH * b) / (r * r * a + b);
    height = clamp(projected, Math.min(h, Math.max(0.04, 0.04 / r)), Math.min(maxH, maxW / r));
    width = height * r;
  }
  return { ...edit, crop: {
    x: west ? anchorX - width : anchorX, y: north ? anchorY - height : anchorY,
    w: width, h: height,
  } };
}

// Inverse-rotate the frame corners to find the minimum zoom that covers all edges.
export function geometry(source: Size, edit: Edit) {
  const { width, height } = oriented(source, edit.turns);
  const radians = edit.angle * Math.PI / 180;
  const zoom = Math.cos(radians) + Math.abs(Math.sin(radians)) * Math.max(width / height, height / width);
  const { w, h } = edit.crop;
  return {
    width, height, zoom, rotation: radians + edit.turns * Math.PI / 2,
    output: {
      width: Math.max(1, Math.round(width * w / zoom)),
      height: Math.max(1, Math.round(height * h / zoom)),
    },
  };
}

// One source-to-canvas transform for the editing surface, comparison and full export.
export function render(canvas: HTMLCanvasElement, image: HTMLImageElement, edit: Edit, limit = Infinity) {
  const { naturalWidth, naturalHeight } = image;
  const { width, height, zoom, rotation, output } = geometry({ width: naturalWidth, height: naturalHeight }, edit);
  const { x, y, w, h } = edit.crop;
  const scale = Math.min(1, limit / Math.max(output.width, output.height));
  canvas.width = Math.max(1, Math.round(output.width * scale));
  canvas.height = Math.max(1, Math.round(output.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.imageSmoothingQuality = "high";
  ctx.scale(canvas.width / (width * w), canvas.height / (height * h));
  ctx.translate(width * (0.5 - x), height * (0.5 - y));
  ctx.rotate(rotation);
  ctx.scale(zoom, zoom);
  ctx.drawImage(image, -naturalWidth / 2, -naturalHeight / 2);
}
