import { useEffect, useRef, useState } from "react";
import { maxPhotoBytes, maxSide, topics } from "../lib/guide";
import type { Overlay, Review } from "../lib/review";

async function preparePhoto(image: HTMLImageElement) {
  await image.decode();
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  // Encode the bounded preview immediately. Chrome can defer toBlob until idle on retries.
  const [prefix, encoded] = canvas.toDataURL("image/jpeg", 0.86).split(",");
  if (prefix !== "data:image/jpeg;base64" || encoded.length > maxPhotoBytes * 4 / 3) {
    throw new Error("Invalid preview");
  }
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  return new Blob([bytes], { type: "image/jpeg" });
}

export function useVision(provider: string | null) {
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");
  const [review, setReview] = useState<Review | null>(null);
  const [index, select] = useState(0);
  const [visible, show] = useState(true);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function reset() {
    active.current?.abort();
    active.current = null;
    setConsent(false);
    setStatus("idle");
    setReview(null);
    select(0);
    show(true);
  }

  async function analyze(image: HTMLImageElement | null) {
    if (!image || !provider || !consent || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setConsent(false);
    setStatus("busy");
    try {
      const body = await preparePhoto(image);
      controller.signal.throwIfAborted();
      const response = await fetch("/api/review", {
        method: "POST", body, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(60_000)]),
        cache: "no-store", redirect: "error",
        headers: { "X-Frame-Consent": "yes", "X-Frame-Provider": provider },
      });
      if (!response.ok) throw new Error("Review unavailable");
      const result: Review = await response.json();
      if (controller.signal.aborted) return;
      setReview(result);
      setStatus("idle");
    } catch {
      if (!controller.signal.aborted) setStatus("failed");
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return { consent, setConsent, status, review, index, select, visible, show, reset, analyze, provider };
}

type Vision = ReturnType<typeof useVision>;

export function VisionPanel({ vision, onAnalyze }: { vision: Vision; onAnalyze: () => void }) {
  const { provider, review, status, consent, setConsent } = vision;
  if (!provider) return <p className="vision muted">AI review is unavailable on this server. Local analysis is active.</p>;
  if (review) return <section className="vision">
    <h3>AI composition review</h3>
    <p role="status">{review.suggestions.length} visual {review.suggestions.length === 1 ? "suggestion" : "suggestions"} ready. <a href="#preview">View on photo</a></p>
    <p>{review.observations.subject}</p>
    <details>
      <summary>Explore composition</summary>
      <dl>{(Object.keys(topics) as (keyof typeof topics)[]).filter(key => key !== "subject").map(key =>
        <div key={key}><dt>{topics[key]}</dt><dd>{review.observations[key]}</dd></div>
      )}</dl>
    </details>
    <small>AI can misread a scene. Compare the guides with your intent.</small>
  </section>;

  return <section className="vision">
    <h3>AI composition review</h3>
    {status === "busy" ? <>
      <p role="status">Reviewing the composition…</p>
      <button className="quiet" onClick={vision.reset}>Cancel review</button>
    </> : <>
      <p>Get subject-aware feedback and visual suggestions. Frame sends a resized JPEG without original metadata through this server to <strong>{provider}</strong>. Frame keeps no copy. Provider retention policies apply.</p>
      <label><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} /> I agree to send this photo for one AI review.</label>
      <button className="primary" disabled={!consent} onClick={onAnalyze}>Send for AI review</button>
      {status === "failed" && <p role="alert">AI review failed. Local feedback is still available. Check consent to try again.</p>}
    </>}
  </section>;
}

export function Annotation({ overlay }: { overlay: Overlay }) {
  const { kind, x1, y1, x2, y2 } = overlay;
  if (kind === "line") return <svg className="annotation" viewBox="0 0 1 1" preserveAspectRatio="none">
    <line x1={x1} y1={y1} x2={x2} y2={y2} vectorEffect="non-scaling-stroke" />
  </svg>;
  return <div className={"annotation " + kind} style={{
    left: x1 * 100 + "%", top: y1 * 100 + "%",
    width: (x2 - x1) * 100 + "%", height: (y2 - y1) * 100 + "%",
  }} />;
}

export function Suggestions({ vision, onEdit }: { vision: Vision; onEdit: () => void }) {
  const { review, index, select, visible, show } = vision;
  if (!review) return null;
  const tip = review.suggestions[index];
  return <section className="suggestions">
    <div className="guide-set" role="group" aria-label="Visual suggestions">
      {review.suggestions.map(({ change, overlay }, i) =>
        <button key={i} title={change} aria-pressed={index === i} onClick={() => { select(i); show(true); }}>
          {i + 1} · {overlay.kind}
        </button>)}
      <button className="compare" onClick={() => show(!visible)}>{visible ? "Hide" : "Show"} overlay</button>
    </div>
    <div aria-live="polite">
      <h3>{tip.change}</h3>
      <p>{tip.why}</p>
      <p><strong>Try this</strong> {tip.how}</p>
      {tip.overlay.kind === "crop" && <button className="edit-link" onClick={onEdit}>Edit this crop →</button>}
    </div>
  </section>;
}
