import { z } from "zod";
import { focalLimits, kinds, maxCamera, styles, type Brief, type Kind } from "./brief.ts";
import { coordinate, sentence } from "./review.ts";

const focal = z.strictObject({
  min: z.number().min(focalLimits.min).max(focalLimits.max),
  max: z.number().min(focalLimits.min).max(focalLimits.max),
}).refine(({ min, max }) => min <= max, "Invalid focal range");

export const briefSchema: z.ZodType<Brief> = z.strictObject({
  styles: z.array(z.enum(styles)).max(styles.length)
    .refine(list => new Set(list).size === list.length, "Repeated style"),
  camera: z.string().trim().min(1).max(maxCamera).regex(/^\P{Cc}+$/u).nullable(),
  lens: focal.nullable(),
});

// A single photo cannot support exact distances or light readings, so reject answers that claim them.
const measurement = /\d\s*-?\s*(?:cm|m|km|met(?:er|re)s?|f(?:oo|ee)?t|inch(?:es)?|yards?|lux|lumens?|kelvin)\b|\d{4,5}\s?K\b/i;
const focalLength = /\d+(?:\.\d+)?\s*-?\s*mm\b/gi;
const claimsMeasurement = (text: string) => measurement.test(text.replace(focalLength, ""));
const grounded = sentence.refine(text => !claimsMeasurement(text), "Unsupported measurement");
const label = z.string().trim().min(1).max(60);

const area = z.strictObject({ x1: coordinate, y1: coordinate, x2: coordinate, y2: coordinate })
  .refine(({ x1, y1, x2, y2 }) => x2 - x1 >= 0.01 && y2 - y1 >= 0.01, "Invalid area");

const feature = z.strictObject({
  kind: z.enum(Object.keys(kinds) as [Kind, ...Kind[]]),
  label,
  observed: grounded,
  potential: grounded,
  area,
});

const baseShot = z.strictObject({
  title: z.string().trim().min(1).max(85),
  style: z.enum(styles),
  idea: grounded,
  basedOn: z.array(z.number().int().min(1)).min(1).max(4),
  position: grounded,
  angle: grounded,
  placement: grounded,
  framing: grounded,
  light: grounded,
  verify: grounded,
  area,
});

const setting = z.string().trim().min(1).max(60);
const baseSettings = z.strictObject({ aperture: setting, shutter: setting, iso: setting, reason: sentence });

export type Area = z.infer<typeof area>;
export type Settings = z.infer<typeof baseSettings> & { focal?: z.infer<typeof focal> | null };
export type Shot = z.infer<typeof baseShot> & { settings?: Settings };
export type Scout = {
  scene: { summary: string; light: { observed: string; inferred: string } };
  features: z.infer<typeof feature>[];
  shots: Shot[];
  unknowns: string[];
};

/** Settings only exist when gear was supplied, and shots stay within the chosen styles. */
export function scoutSchema(brief: Brief): z.ZodType<Scout> {
  const styled = baseShot.extend({ style: z.enum(brief.styles.length ? brief.styles : styles) });
  const settings = brief.lens ? baseSettings.extend({ focal: focal.nullable() }) : baseSettings;
  const shot: z.ZodType<Shot> = brief.camera || brief.lens ? styled.extend({ settings }) : styled;
  return z.strictObject({
    scene: z.strictObject({
      summary: grounded,
      light: z.strictObject({ observed: grounded, inferred: grounded }),
    }),
    features: z.array(feature).min(2).max(8),
    shots: z.array(shot).min(3).max(5),
    unknowns: z.array(grounded).min(1).max(4),
  }).superRefine(({ features, shots }, ctx) => {
    if (new Set(shots.map(({ title }) => title.toLowerCase())).size < shots.length) {
      ctx.addIssue({ code: "custom", path: ["shots"], message: "Shots must be distinct" });
    }
    shots.forEach(({ basedOn }, i) => {
      if (new Set(basedOn).size < basedOn.length || basedOn.some(n => n > features.length)) {
        ctx.addIssue({ code: "custom", path: ["shots", i, "basedOn"], message: "Unknown feature" });
      }
    });
  });
}

/** Drop a focal length the photographer's lens cannot reach instead of presenting it as advice. */
export function fitToLens(scout: Scout, { lens }: Brief): Scout {
  if (!lens) return scout;
  return { ...scout, shots: scout.shots.map(shot => {
    const range = shot.settings?.focal;
    if (!range || (range.min >= lens.min && range.max <= lens.max)) return shot;
    return { ...shot, settings: { ...shot.settings!, focal: null } };
  }) };
}
