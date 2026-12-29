import { z } from "zod";
import { figures, portraitStyles, type BodyPart, type FigureName, type PortraitBrief } from "./poses.ts";
import { suggestion } from "./review.ts";
import {
  area, cameraField, fitShots, focal, gearSettings, grounded, shotTitle, uniqueTitles, type Settings,
} from "./scout.ts";

// Direction should never turn into commentary on someone's looks.
const appearance = /\b(?:attractive(?:ness)?|handsome|ugly|good-looking|sexy|chubby|overweight|skinny|slimm(?:er|ing)|double chin|(?:beautiful|pretty|gorgeous) (?:face|features|smile|eyes|person|woman|man|girl|boy|model|subject)|(?:look|looks|appear|appears) (?:more |very )?(?:beautiful|pretty|gorgeous|younger|older))\b/i;
export const judgesAppearance = (text: string) => appearance.test(text);
const respectful = grounded.refine(text => !judgesAppearance(text), "Comments on appearance");

const parts = <T extends z.ZodType>(part: T) => ({ hands: part, posture: part, gaze: part, shoulders: part, weight: part });

export const portraitBriefSchema: z.ZodType<PortraitBrief> = z.strictObject({
  mode: z.enum(["plan", "review"]),
  styles: z.array(z.enum(portraitStyles)).max(portraitStyles.length)
    .refine(list => new Set(list).size === list.length, "Repeated style"),
  camera: cameraField,
  lens: focal.nullable(),
  seed: z.strictObject({ title: shotTitle, idea: grounded, position: grounded, placement: grounded, area }).nullable(),
}).refine(({ mode, seed }) => mode === "plan" || !seed, "Only plans start from a Scout shot");

const basePose = z.strictObject({
  title: shotTitle.refine(text => !judgesAppearance(text), "Comments on appearance"),
  style: z.enum(portraitStyles),
  idea: respectful,
  observed: respectful,
  diagram: z.enum(Object.keys(figures) as [FigureName, ...FigureName[]]),
  body: z.strictObject(parts(respectful)),
  placement: respectful,
  position: respectful,
  angle: respectful,
  framing: respectful,
  light: respectful,
  verify: respectful,
  area,
});
const light = z.strictObject({ observed: respectful, inferred: respectful });
// A hidden or cropped body part has no observation, so null is the only honest answer.
const reading = z.strictObject({ observed: respectful.nullable(), suggestion: respectful });
const change = suggestion.refine(
  ({ change, why, how }) => ![change, why, how].some(judgesAppearance), "Comments on appearance");

export type Pose = z.infer<typeof basePose> & { settings?: Settings };
type Light = z.infer<typeof light>;
export type Plan = { status: "plan"; summary: string; light: Light; poses: Pose[]; unknowns: string[] };
export type Critique = {
  status: "review"; summary: string; light: Light; strengths: string[];
  reading: Record<BodyPart, z.infer<typeof reading>>;
  composition: z.infer<typeof suggestion>[]; poses: Pose[]; unknowns: string[];
};
export type NoPerson = { status: "no-person"; note: string };
export type Portrait = Plan | Critique | NoPerson;

export function portraitSchema(brief: PortraitBrief): z.ZodType<Portrait> {
  const styled = basePose.extend({ style: z.enum(brief.styles.length ? brief.styles : portraitStyles) });
  const settings = gearSettings(brief);
  const pose: z.ZodType<Pose> = settings ? styled.extend({ settings }) : styled;
  const shared = {
    summary: respectful,
    light,
    poses: z.array(pose).min(3).max(5).refine(uniqueTitles, "Poses must be distinct"),
    unknowns: z.array(respectful).min(1).max(4),
  };
  if (brief.mode === "plan") return z.strictObject({ status: z.literal("plan"), ...shared });
  return z.discriminatedUnion("status", [
    z.strictObject({
      status: z.literal("review"), ...shared,
      strengths: z.array(respectful).min(1).max(3),
      reading: z.strictObject(parts(reading)),
      composition: z.array(change).min(1).max(3),
    }),
    z.strictObject({ status: z.literal("no-person"), note: respectful }),
  ]);
}

export function fitPortrait(portrait: Portrait, brief: PortraitBrief): Portrait {
  return portrait.status === "no-person" ? portrait : { ...portrait, poses: fitShots(portrait.poses, brief.lens) };
}
