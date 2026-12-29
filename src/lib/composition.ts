export type Point = { x: number; y: number };
export type ImagePixels = { width: number; height: number; data: ArrayLike<number> };
export type CompositionResult = {
  contrastCenter: Point | null;
  nearestThird: Point | null;
  thirdsDistance: number | null;
  leftDetail: number | null;
  topDetail: number | null;
  lowTone: number;
  highTone: number;
  detailStrength: number;
};
export type Advice = { title: string; observation: string; action: string };

const thirds: Point[] = [
  { x: 1 / 3, y: 1 / 3 }, { x: 2 / 3, y: 1 / 3 },
  { x: 1 / 3, y: 2 / 3 }, { x: 2 / 3, y: 2 / 3 },
];
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** Estimate visual detail using luminance gradients. Never identifies a semantic subject. */
export function analyzeComposition({ width, height, data }: ImagePixels): CompositionResult {
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 3 || height < 3 ||
      data.length !== width * height * 4) throw new Error("Invalid image pixels");
  const gray = new Float32Array(width * height);
  let low = 0;
  let high = 0;
  for (let i = 0; i < gray.length; i++) {
    const j = i * 4;
    // Composite transparency over neutral gray so invisible RGB does not influence findings.
    const a = data[j + 3] / 255;
    const y = (0.2126 * data[j] + 0.7152 * data[j + 1] + 0.0722 * data[j + 2]) * a + 128 * (1 - a);
    gray[i] = y;
    if (y <= 12) low++;
    if (y >= 243) high++;
  }
  let total = 0, left = 0, top = 0, wx = 0, wy = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      const dx = (gray[i + 1] - gray[i - 1]) / 2;
      const dy = (gray[i + width] - gray[i - width]) / 2;
      const weight = Math.max(0, Math.hypot(dx, dy) - 5);
      total += weight;
      const nx = (x + 0.5) / width, ny = (y + 0.5) / height;
      wx += nx * weight; wy += ny * weight;
      if (nx < 0.5) left += weight;
      else if (nx === 0.5) left += weight / 2;
      if (ny < 0.5) top += weight;
      else if (ny === 0.5) top += weight / 2;
    }
  }
  const strength = total / ((width - 2) * (height - 2));
  const center = strength >= 0.5 ? { x: wx / total, y: wy / total } : null;
  const nearest = center ? thirds.reduce((a, b) => distance(center, a) <= distance(center, b) ? a : b) : null;
  return {
    contrastCenter: center, nearestThird: nearest,
    thirdsDistance: center && nearest ? distance(center, nearest) : null,
    leftDetail: center ? left / total : null,
    topDetail: center ? top / total : null,
    lowTone: low / gray.length,
    highTone: high / gray.length,
    detailStrength: strength,
  };
}

export function compositionAdvice(result: CompositionResult): Advice[] {
  const advice: Advice[] = [];
  if (!result.contrastCenter || result.thirdsDistance === null) {
    advice.push({ title: "Focal point", observation: "The photo has little detectable local contrast at this analysis size.",
      action: "Decide what you want the viewer to notice first. Try a tighter frame or stronger separation if that serves your intention." });
  } else if (result.thirdsDistance < 0.10) {
    advice.push({title: "Subject placement", observation: "The center of detected detail is close to a rule-of-thirds intersection.",
      action: "Check whether your intended subject actually occupies that point. Keep the placement if it directs attention effectively."});
  } else {
    advice.push({title: "Subject placement", observation: "The center of detected detail is away from the four thirds intersections.",
      action: "Compare the current frame with a thirds-based crop. A centered or deliberately off-center framing can also work well."});
  }
  if (result.leftDetail === null) {
    advice.push({title:"Visual balance", observation:"There is not enough detail to estimate left–right visual weight reliably.",
      action:"Use the center guide to compare shapes, empty space, and symmetry yourself."});
  } else {
    const detail = result.leftDetail;
    const lopsided = Math.abs(detail - 0.5) > 0.2;
    advice.push({title:"Visual balance",
      observation:lopsided ? "Detected detail is concentrated on the " + (detail > 0.5 ? "left" : "right") + " side." : "Detected detail is fairly distributed between the left and right halves.",
      action:lopsided ? "Check whether the quieter side provides purposeful negative space. If not, try shifting the frame or excluding busy details." : "Review whether the balance supports your subject or competes for attention. Intentional asymmetry can create energy."});
  }
  if (result.lowTone > 0.12 || result.highTone > 0.12) {
    const areas = result.lowTone > 0.12 && result.highTone > 0.12 ? "very dark and very bright" : result.lowTone > 0.12 ? "very dark" : "very bright";
    advice.push({title:"Tonal separation", observation:"A substantial part of the photo is " + areas + ".",
      action:"Check whether these areas support the subject or draw attention away. Large solid light or dark areas may be intentional; this is not proof of clipping."});
  } else {
    advice.push({title:"Tonal separation", observation:"Only a limited proportion of pixels fall near the darkest or brightest luminance ranges.",
      action:"Look for local contrast around the main subject. Try changing your shooting angle or light direction if the subject blends into the background."});
  }
  return advice;
}
