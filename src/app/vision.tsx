import { useState } from "react";
import { topics } from "../lib/guide";
import type { Overlay, Review } from "../lib/review";
import { ConsentForm, useAnalysis } from "./request";

export function useVision(provider: string | null) {
  const { result: review, send: analyze, reset: cancel, ...request } = useAnalysis<Review>(provider, "/api/review");
  const [index, select] = useState(0);
  const [visible, show] = useState(true);

  function reset() {
    cancel();
    select(0);
    show(true);
  }

  return { ...request, review, index, select, visible, show, reset, analyze };
}

type Vision = ReturnType<typeof useVision>;

export function VisionPanel({ vision, onAnalyze }: { vision: Vision; onAnalyze: () => void }) {
  const { provider, review, status } = vision;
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
    </> : <ConsentForm request={vision} agreement="I agree to send this photo for one AI review." action="Send for AI review" onSend={onAnalyze}
      failure="AI review failed. Local feedback is still available. Check consent to try again.">
      Get subject-aware feedback and visual suggestions. Frame sends a resized JPEG without original metadata through this server to <strong>{provider}</strong>. Frame keeps no copy. Provider retention policies apply.
    </ConsentForm>}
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
