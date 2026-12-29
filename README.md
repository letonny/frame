# Frame

Frame is a single-photo composition assistant built with Next.js, React and TypeScript. Milestone 3 adds an interactive composition studio. Local feedback, editing and export work without a model or API key. A vision model can optionally suggest crops and explain them.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [Frame](http://localhost:3000). Drop or choose a JPEG, PNG or WebP up to 20 MB and 60 megapixels. Switch between thirds, center, diagonal and golden-ratio guides, or hide the guides. The detail marker and left/right meter estimate where contrast is concentrated.

## Composition studio

Select **Open studio** beside the photo. The editor starts with the selected AI crop or the first available crop. If the review has no crop, you start with the full frame. Lines and highlighted regions remain review annotations. You can also choose **Edit this crop** directly from a crop suggestion.

- **Edit crop** shows an adjustable boundary and a clean result. Drag inside the rectangle to move it, or drag any corner to resize. Tab to a handle and use the arrow keys for small adjustments. Hold Shift for larger steps.
- **Compare original** places the untouched original beside the current composition. Choose **Edit crop** to return to the handles. On phones, the editing view stacks the images to give the controls more room.
- **Aspect** offers Free, Original, 1:1, 4:5, 3:2, 9:16 and 16:9. Original locks the oriented photo's proportions. Free unlocks the corners. Guides follow the crop and stay out of the exported image.
- **Rotate** turns the image and selection together in 90° steps. A non-square numeric preset unlocks after a quarter turn. **Straighten** adjusts the horizon by up to 15° in either direction. Use the center guide as a level. Click the angle value to return to zero.
- When AI crops are available, choose one below the controls to restore its exact boundaries and read the rationale. After you adjust it, the explanation describes the starting suggestion. **Undo** steps back through up to 50 changes, including **Reset**, which restores the original frame.
- **Export PNG** downloads a separate `-frame.png` file. The Canvas API renders from the original decoded photo, independent of the smaller previews and AI upload. Straightening trims just enough to avoid empty corners and reduces output dimensions accordingly. The displayed dimensions reflect the export. PNG preserves transparency and avoids another lossy compression pass. Source metadata is omitted and browser canvas limits apply to large images.

Returning to the review keeps your edits in memory. Replacing or removing the photo, refreshing, or closing the page clears them. The studio never uploads edits or modifies the source file.

## Enable AI review

1. Copy `.env.example` to `.env.local` in the project root. For PowerShell, run `Copy-Item .env.example .env.local`.
2. Set the server variables below and restart Next.js. On a deployed server, use the host's secret settings. Keep credentials out of version control and never prefix them with `NEXT_PUBLIC_`.
3. Choose a photo, check the provider host shown in the review panel, give consent and select **Send for AI review**. A retry or another photo requires fresh consent.

| Variable | Purpose |
| --- | --- |
| `FRAME_AI_API_KEY` | Bearer token for the configured provider. Required for the default OpenAI endpoint. Leave blank for an unauthenticated local service. |
| `FRAME_AI_MODEL` | Vision model ID. Defaults to `gpt-4.1-mini` for OpenAI. Set explicitly for custom endpoints. |
| `FRAME_AI_ENDPOINT` | Full Chat Completions URL. Defaults to `https://api.openai.com/v1/chat/completions`. HTTPS is required except on loopback. |

To use another provider, set all three values for that service. For example, a local endpoint might be `http://127.0.0.1:8000/v1/chat/completions` on the **Next.js server**. The service must accept OpenAI-compatible system and user messages, JPEG data URLs in `image_url`, and `response_format` set to `json_object`. Use a trusted endpoint. Frame sends the configured token and photo to it and refuses redirects. To disable AI, clear the endpoint and key.

## Reading the review

**Explore composition** expands the model's observations about placement, thirds and symmetry, leading lines and natural framing, space and balance, distractions, depth, lighting, viewpoint and cropping. The model is prompted to explain uncertainty and offer creative alternatives. Its subject guesses, light estimates and annotations can be wrong.

Select a numbered suggestion below the photo for the change, reasoning and shooting or editing steps. A cyan region highlights an area, a line traces a path, and a crop dims the area outside the proposed frame. Toggle the overlay to compare. The guides never edit the file. Coordinates run from 0 to 1 across the displayed photo, starting at the top left. The overlay and image share a container at every viewport size.

## Privacy and fallback

- Selecting a file runs local analysis only. The browser downsamples the image, composites transparency over gray and measures luminance gradients and tonal extremes. Contrast can differ from the intended subject. Tonal extremes alone cannot establish RAW clipping.
- After consent, the browser sends a newly encoded JPEG up to 1536 pixels on the longest edge and 3 MiB to `POST /api/review`. It omits the filename and original metadata. Visible identifying details remain. The server checks the consent and provider headers, bounds the body, decodes and re-encodes it with Sharp, then requests a review.
- Frame keeps photos in memory, writes no photo files or database records, and disables HTTP caching for review requests and responses. Removing or replacing a photo revokes its object URL and cancels pending review work. Cancellation cannot recall a photo already sent. Check provider retention and pricing before use.
- Zod validates the required observations, one to four recommendations and normalized geometry. Missing configuration, timeouts, refusals, malformed output and provider errors leave local analysis available.
- Before public deployment, restrict access and rate-limit the review endpoint to control usage and costs. Consent headers do not authenticate callers. Disable request body logging and disk buffering in any hosting proxies.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The tests use synthetic images and a mocked provider. They cover local analysis, consent, response validation, normalized crop geometry, aspect locks, rotation and straightening. They require no credentials or external photo transfers.

For a manual check, try an off-center crop on both portrait and landscape images. Compare the same selection at narrow and wide widths. Drag a corner, straighten, undo, then export and check the PNG dimensions against the preview. Replace the photo and confirm that annotations and editing history clear and no review is sent automatically.
