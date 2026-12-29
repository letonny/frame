// Shared with the browser, so keep this file free of Zod.
export const styles = ["portrait", "street", "landscape", "architecture"] as const;
export type Style = typeof styles[number];

export const kinds = {
  subject: "Subjects",
  background: "Backgrounds",
  texture: "Textures",
  architecture: "Architecture",
  light: "Light",
};
export type Kind = keyof typeof kinds;

export type Lens = { min: number; max: number };
export type Gear = { camera: string | null; lens: Lens | null };
/** An empty style list means the photographer is open to anything. */
export type Brief = Gear & { styles: Style[] };

export const maxCamera = 60;
export const focalLimits: Lens = { min: 1, max: 2000 };

/** Reads the two focal length fields. One value on its own describes a prime. */
export function parseLens(from: string, to: string): Lens | null | "invalid" {
  const values = [from, to].map(value => value.trim().replace(/\s*mm$/i, "").replace(",", ".")).filter(Boolean);
  if (!values.length) return null;
  if (!values.every(value => /^\d+(\.\d+)?$/.test(value))) return "invalid";
  const min = Number(values[0]), max = Number(values.at(-1));
  return min >= focalLimits.min && max <= focalLimits.max && min <= max ? { min, max } : "invalid";
}

export function focalText({ min, max }: Lens) {
  return (min === max ? min : min + "–" + max) + " mm";
}

export function gearText({ camera, lens }: Gear) {
  return [camera, lens && focalText(lens)].filter(Boolean).join(" · ");
}
