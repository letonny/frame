// Shared with the browser, so keep this file free of Zod.
import type { Gear } from "./brief.ts";

export const portraitStyles = ["casual", "candid", "cinematic", "editorial", "professional", "lifestyle"] as const;
export type PortraitStyle = typeof portraitStyles[number];
export type Mode = "plan" | "review";

export const body = {
  hands: "Hands",
  posture: "Posture",
  gaze: "Gaze",
  shoulders: "Shoulders",
  weight: "Weight distribution",
} as const;
export type BodyPart = keyof typeof body;

type Point = [x: number, y: number];
type Limb = [Point, Point, Point];
/** Hand-drawn joints for a generic figure. They never come from a photo or from the model. */
export type Figure = {
  name: string;
  /** Tells the model what each drawing shows. */
  about: string;
  view: [x: number, y: number, width: number, height: number];
  head: Point;
  arms: [Limb, Limb];
  legs?: [Limb, Limb];
  waist?: [Point, Point];
  prop?: string;
  scale?: number;
};

export const figures = {
  standing: {
    name: "Standing", about: "standing, arms relaxed at the sides", view: [10, 0, 80, 198], head: [51, 20],
    arms: [[[36, 47], [29, 74], [32, 99]], [[65, 45], [73, 72], [70, 97]]],
    legs: [[[43, 101], [38, 144], [33, 188]], [[59, 99], [60, 144], [59, 189]]],
  },
  "hand-on-hip": {
    name: "Hand on hip", about: "standing with one hand on the hip", view: [10, 0, 90, 198], head: [49, 20],
    arms: [[[35, 45], [28, 73], [30, 99]], [[64, 47], [88, 72], [64, 93]]],
    legs: [[[42, 99], [41, 144], [42, 189]], [[58, 101], [66, 143], [72, 186]]],
  },
  leaning: {
    name: "Leaning", about: "standing with the back against a wall and one foot raised on it", view: [20, 0, 80, 198], head: [70, 21],
    arms: [[[60, 48], [50, 74], [61, 97]], [[80, 47], [84, 74], [78, 99]]],
    legs: [[[59, 102], [50, 145], [47, 189]], [[74, 101], [50, 128], [82, 150]]],
    prop: "M88 4V194",
  },
  walking: {
    name: "Walking", about: "mid-stride with arms swinging", view: [10, 0, 88, 198], head: [55, 20],
    arms: [[[44, 47], [32, 73], [26, 95]], [[63, 46], [73, 71], [87, 86]]],
    legs: [[[45, 100], [38, 143], [18, 182]], [[59, 99], [72, 141], [80, 188]]],
  },
  seated: {
    name: "Seated", about: "sitting upright on a ledge or seat, hands on the thighs", view: [8, 10, 102, 164], head: [38, 28],
    arms: [[[25, 55], [22, 83], [52, 99]], [[51, 54], [57, 80], [74, 100]]],
    legs: [[[28, 108], [74, 111], [70, 164]], [[45, 107], [89, 112], [94, 165]]],
    prop: "M12 123H64V168",
  },
  "seated-forward": {
    name: "Seated, leaning in", about: "sitting and leaning forward with forearms on the knees", view: [8, 10, 106, 164], head: [68, 32],
    arms: [[[47, 59], [66, 97], [92, 92]], [[69, 63], [84, 97], [99, 95]]],
    legs: [[[25, 107], [73, 110], [66, 164]], [[41, 109], [89, 112], [93, 165]]],
    prop: "M12 123H60V168",
  },
  crouching: {
    name: "Kneeling", about: "crouching or kneeling on one knee", view: [5, 45, 90, 150], head: [48, 66],
    arms: [[[34, 92], [28, 117], [46, 135]], [[60, 91], [70, 112], [74, 128]]],
    legs: [[[37, 142], [42, 182], [12, 186]], [[53, 142], [79, 138], [78, 187]]],
  },
  close: {
    name: "Head and shoulders", about: "a head-and-shoulders view with one hand near the jaw", view: [0, 8, 116, 142], head: [52, 45],
    arms: [[[20, 95], [12, 130], [20, 160]], [[84, 97], [104, 138], [70, 76]]],
    waist: [[32, 160], [74, 160]], scale: 2,
  },
} satisfies Record<string, Figure>;
export type FigureName = keyof typeof figures;

/** A Scout shot carried into Plan. Text only: the photo itself moves in memory. */
export type Seed = {
  title: string; idea: string; position: string; placement: string;
  area: { x1: number; y1: number; x2: number; y2: number };
};
export type PortraitBrief = Gear & { mode: Mode; styles: PortraitStyle[]; seed: Seed | null };
