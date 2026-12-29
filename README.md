# Frame

Frame is a photography assistant built with Next.js, React and TypeScript. It has three workspaces. **Composition** reviews one photo and lets you edit its crop. **Scout** looks at a photo of your surroundings and suggests shots you could make there. **Portrait** plans poses for a place or reviews a portrait you have made. Local feedback, editing and export work without a model or API key. AI reviews, scouting and portrait direction need a vision model.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [Frame](http://localhost:3000). Drop or choose a JPEG, PNG or WebP up to 20 MB and 60 megapixels. Switch between thirds, center, diagonal and golden-ratio guides, or hide the guides. The detail marker and left/right meter estimate where contrast is concentrated.

Each workspace includes an AI-generated sample. **Try sample** opens it locally. On supported phones, **Take photo** opens the camera. The help button explains privacy and keyboard controls. Select the inspector heading to collapse or expand feedback.

## Composition studio

Select **Open studio** beside the photo. The editor starts with the selected AI crop or the first available crop. If the review has no crop, you start with the full frame. Lines and highlighted regions remain review annotations. You can also choose **Edit this crop** directly from a crop suggestion.

- **Edit crop** shows an adjustable boundary and a clean result. Drag inside the rectangle to move it, or drag any corner to resize. Tab to a handle and use the arrow keys for small adjustments. Hold Shift for larger steps.
- **Compare original** places the untouched original beside the current composition. Choose **Edit crop** to return to the handles. On phones, the editing view stacks the images to give the controls more room.
- **Aspect** offers Free, Original, 1:1, 4:5, 3:2, 9:16 and 16:9. Original locks the oriented photo's proportions. Free unlocks the corners. Guides follow the crop and stay out of the exported image.
- **Rotate** turns the image and selection together in 90° steps. A non-square numeric preset unlocks after a quarter turn. **Straighten** adjusts the horizon by up to 15° in either direction. Use the center guide as a level. Click the angle value to return to zero.
- When AI crops are available, choose one below the controls to restore its exact boundaries and read the rationale. After you adjust it, the explanation describes the starting suggestion. **Undo** steps back through up to 50 changes, including **Reset**, which restores the original frame.
- **Export PNG** downloads a separate `-frame.png` file. The Canvas API renders from the original decoded photo, independent of the smaller previews and AI upload. Straightening trims just enough to avoid empty corners and reduces output dimensions accordingly. The displayed dimensions reflect the export. PNG preserves transparency and avoids another lossy compression pass. Source metadata is omitted and browser canvas limits apply to large images.

Returning to the review keeps your edits in memory. Replacing or removing the photo, refreshing, or closing the page clears them. The studio never uploads edits or modifies the source file.

## Location scout

Open **Scout** in the workspace navigation, or go to `/scout`. Scouting requires the AI setup below.

1. Add a photo of your surroundings.
2. Choose any of portrait, street, landscape and architecture. Leave them all off for a mix.
3. Optionally enter your camera body and lens focal range in mm. Fill in one box for a prime.
4. Give consent and select **Scout this location**.

You get two to eight visible scene details and three to five distinct shot ideas. Each idea covers camera position, shooting angle, subject placement, framing and lighting, and names the scene details it builds on. Select a numbered area on the photo, or its button in **Location notes**, to read about it. **Shot ideas** and **Scene details** switch between the two sets of areas. **Hide areas** clears the photo.

Labels show how far to trust each statement:

- **Observed** describes what the model reports seeing in the photo.
- **Inferred** interprets that evidence, or names something to check on location.
- **Suggested** is creative advice.

The scene read also lists what the photo cannot show. These labels come from the model, so an observation can still be wrong.

Camera settings appear only when you enter a camera or lens. They are starting points, not readings from the photo. Focal lengths refer to the marking on your lens, and Frame withholds any that fall outside the range you entered.

To change your brief, select **Change brief and scout again**. This clears the current results and needs fresh consent. Switching between workspaces keeps your photos, results and unsaved edits. Refreshing or closing the page clears them.

## Portrait director

Open **Portrait** in the workspace navigation, or go to `/portrait`. It needs the AI setup below and has two modes, each with its own photo and results:

- **Plan a portrait** starts from a photo of the place.
- **Review a portrait** starts from a finished portrait. It describes what works, reads the visible pose and suggests one to three composition changes. If the model cannot see a person clearly enough, it says so instead of reviewing.

Choose any of casual, candid, cinematic, editorial, professional and lifestyle, add optional gear, give consent and send. The style and gear fields are shared by both modes.

Both modes return three to five poses. Each gives directions for hands, posture, gaze, shoulders and weight distribution, then subject placement, camera position, angle, framing and light. Camera settings follow the same rules as Scout. In a review, body parts that are cropped or hidden are marked as not clearly visible.

**Pose drawings are generic illustrations.** They come from a fixed set in `src/lib/poses.ts`, and the model only picks the closest one. Frame does not detect body landmarks or track poses. Dashed areas on the photo are suggested placements. Plans also show the drawing inside the selected area. Reviews never draw a figure over the person.

To start from a Scout result, select a shot marked **Portrait** and choose **Plan poses for this shot**. Frame moves the photo, shot and any gear into Plan, replacing the photo there. Nothing is sent until you consent again.

## Enable AI features

1. Copy `.env.example` to `.env.local` in the project root. For PowerShell, run `Copy-Item .env.example .env.local`.
2. Set the server variables below and restart Next.js. On a deployed server, use the host's secret settings. Keep credentials out of version control and never prefix them with `NEXT_PUBLIC_`.
3. Choose a photo, check the provider host shown in the panel, give consent and send it. A retry or another photo requires fresh consent.

| Variable | Purpose |
| --- | --- |
| `FRAME_AI_API_KEY` | Bearer token for the configured provider. Required for the default OpenAI endpoint. Leave blank for an unauthenticated local service. |
| `FRAME_AI_MODEL` | Vision model ID. Defaults to `gpt-4.1-mini` for OpenAI. Set explicitly for custom endpoints. |
| `FRAME_AI_ENDPOINT` | Full Chat Completions URL. Defaults to `https://api.openai.com/v1/chat/completions`. HTTPS is required except on loopback. |

To use another provider, set all three values for that service. For example, a local endpoint might be `http://127.0.0.1:8000/v1/chat/completions` on the **Next.js server**. The service must accept OpenAI-compatible system and user messages, JPEG data URLs in `image_url`, and `response_format` set to `json_object`. Use a trusted endpoint. Frame sends the configured token and photo to it and refuses redirects. To disable AI, clear the endpoint and key.

## Reading the review

**Explore composition** expands the model's observations about placement, thirds and symmetry, leading lines and natural framing, space and balance, distractions, depth, lighting, viewpoint and cropping. The model is prompted to explain uncertainty and offer creative alternatives. Its subject guesses, light estimates and annotations can be wrong.

Select a numbered suggestion in **Composition review** for the change, reasoning and shooting or editing steps. A cyan region highlights an area, a line traces a path, and a crop dims the area outside the proposed frame. Toggle the overlay to compare. The guides never edit the file. Coordinates run from 0 to 1 across the displayed photo, starting at the top left. The overlay and image share a container at every viewport size.

## Privacy and fallback

- Selecting a file runs local analysis only. The browser downsamples the image, composites transparency over gray and measures luminance gradients and tonal extremes. Contrast can differ from the intended subject. Tonal extremes alone cannot establish RAW clipping.
- After consent, the browser sends a newly encoded JPEG up to 1536 pixels on the longest edge and 3 MiB to `POST /api/review`, `POST /api/scout` or `POST /api/portrait`. All three use the same checks. Scout and Portrait also send your styles, camera, focal range and any transferred Scout shot in the `X-Frame-Brief` header, and the server forwards them to the provider. It omits the filename and original metadata. Visible identifying details remain. The server checks the consent and provider headers, bounds the body, decodes and re-encodes it with Sharp, then requests a review.
- Frame keeps photos in memory, writes no photo files or database records, and disables HTTP caching for AI requests and responses. Removing or replacing a photo revokes its object URL and cancels its pending AI request. Cancellation cannot recall a photo already sent. Check provider retention and pricing before use.
- Zod validates the required observations, one to four recommendations and normalized geometry. Missing configuration, timeouts, refusals, malformed output and provider errors leave local analysis available.
- Scout responses fail validation if a shot cites an unlisted scene detail, repeats another title, ignores the chosen styles or has an unusable area. Numeric distances and light readings such as "3 m" or "5600K" are also rejected, because one photo cannot support them. These checks cannot prove that a description matches the photo.
- Portrait responses follow the same rules. The model is told not to comment on looks or infer personal traits, and responses containing common phrases about attractiveness or body shape are rejected. The phrase list is not exhaustive.
- Ask people for permission before sending a photo of them.
- Before public deployment, restrict access and rate-limit all AI endpoints to control usage and costs. Consent headers do not authenticate callers. Disable request body and `X-Frame-Brief` logging and disk buffering in any hosting proxies.

## Checks

```sh
npm test
npm run lint
npm run typecheck
npm run build
```

The tests use synthetic images and a mocked provider. They cover local analysis, consent, review, scout and portrait validation, gear limits, normalized crop geometry, aspect locks, rotation and straightening. They require no credentials or external photo transfers.

For a manual check, try an off-center crop on both portrait and landscape images. Compare the same selection at narrow and wide widths. Drag a corner, straighten, undo, then export and check the PNG dimensions against the preview. Replace the photo and confirm that annotations and editing history clear and no review is sent automatically.

To check Scout, use a real location photo with a configured provider. Compare each **Observed** statement with the photo, select overlapping areas at phone and desktop widths, and scout once with a lens and once without.

To check Portrait, transfer a portrait shot from Scout, plan it, then review a cropped portrait and a photo without people. Confirm that hidden body parts are not described and that the empty photo is not reviewed.
