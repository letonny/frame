# Frame

Frame is a single-photo composition assistant built with Next.js, React and TypeScript. Local feedback works without a model or an API key. Milestone 2 adds optional, subject-aware feedback from a vision model.

## Run locally

Use Node.js 22 or newer and npm.

```sh
npm ci
npm run dev
```

Open [Frame](http://localhost:3000). Drop or choose a JPEG, PNG or WebP up to 20 MB and 60 megapixels. Switch between thirds, center and diagonal guides, or hide the guides. The detail marker and left/right meter estimate where contrast is concentrated.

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

The tests use synthetic images and a mocked provider. They require no credentials or external photo transfers. For a manual check, compare the same suggestion at narrow and wide widths, switch off the guide and detail marker, and replace the photo. Confirm that annotations clear and no new review is sent automatically.
