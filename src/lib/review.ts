import { z } from "zod";

export const coordinate = z.number().min(0).max(1);
const overlay = z.strictObject({
  kind: z.enum(["region", "line", "crop"]),
  x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate,
}).refine(({ kind, x1, y1, x2, y2 }) => {
  if (kind === "line") return Math.hypot(x2 - x1, y2 - y1) >= 0.01;
  if (x2 <= x1 || y2 <= y1) return false;
  return kind !== "crop" || (x2 - x1) * (y2 - y1) < 1;
}, "Invalid overlay geometry");

export const sentence = z.string().trim().min(1).max(320);
export const suggestion = z.strictObject({
  change: z.string().trim().min(1).max(85),
  why: sentence,
  how: sentence,
  overlay,
});
export const reviewSchema = z.strictObject({
  observations: z.strictObject({
    subject: sentence, alignment: sentence, framing: sentence,
    balance: sentence, background: sentence, depth: sentence,
    light: sentence, viewpoint: sentence, crop: sentence,
  }),
  suggestions: z.array(suggestion).min(1).max(4),
});

export type Review = z.infer<typeof reviewSchema>;
export type Overlay = Review["suggestions"][number]["overlay"];
