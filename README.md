# Frame

A photography composition assistant. Milestone 1 focuses on a single uploaded photo.

## Run locally

Requires Node.js 22 or later.

```bash
npm ci
npm run dev
```

Open http://localhost:3000. Upload a JPEG, PNG or WebP (up to 20 MB). Toggle rule-of-thirds, center or diagonal guides, compare the estimated center of contrast detail with the guides, and read tailored observations about detail placement, balance and tonal separation.

## How it works

Frame decodes the photo locally, downsamples it for analysis, composites transparent pixels over neutral gray, calculates luminance gradients, and estimates the contrast-weighted center and distribution of visual detail. The grid is drawn over the displayed photograph and does not modify its pixels. Images are not uploaded, saved to a database, or sent to a model.

The current implementation is **computer-vision heuristics, not a trained AI model**. A strong contrast region is not necessarily the intended subject. Bright/dark luminance percentages are not a measurement of RAW exposure clipping. A composition rule is a creative tool, not a quality score.

## Checks

```bash
npm test
npm run lint
npm run typecheck
npm run build
```

## Next milestones

1. Add an opt-in multimodal vision backend for subject-aware composition critique, with a server-only API key, validated output and explicit disclosure before any photo leaves the device.
2. Add interactive crop comparisons and validated region annotations.
3. Evaluate recommendations with real photographers; log consented qualitative ratings, without collecting personal photos by default.
4. Environment analysis and portrait pose suggestions.
