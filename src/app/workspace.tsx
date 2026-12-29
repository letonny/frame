"use client";

import { useRef, useState, useEffect } from "react";
import { analyzeComposition, compositionAdvice, type CompositionResult } from "@/lib/composition";
import { Annotation, Suggestions, useVision, VisionPanel } from "./vision";

type Guide = "Thirds" | "Center" | "Diagonals" | "None";
type Photo = { url: string; name: string; width: number; height: number; analysis: CompositionResult };
const accepted = new Set(["image/jpeg", "image/png", "image/webp"]);
const percent = (n: number) => Math.round(n * 100) + "%";

export default function Workspace({ provider }: { provider: string | null }) {
  const vision = useVision(provider);
  const preview = useRef<HTMLImageElement>(null);
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [guide, setGuide] = useState<Guide>("Thirds");
  const [showDetail, setShowDetail] = useState(true);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef(0);
  const activeURL = useRef<string | null>(null);
  useEffect(() => () => {
    request.current++;
    if (activeURL.current) URL.revokeObjectURL(activeURL.current);
  }, []);

  async function loadFile(file?: File) {
    if (!file) return;
    const id = ++request.current;
    setError("");
    setLoading(false);
    if (!accepted.has(file.type) || file.size > 20 * 1024 * 1024 || file.size === 0) {
      setError("Choose a JPEG, PNG, or WebP image under 20 MB."); return;
    }
    setLoading(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (id !== request.current) { URL.revokeObjectURL(url); return; }
      if (image.naturalWidth < 3 || image.naturalHeight < 3 || image.naturalWidth * image.naturalHeight > 60_000_000) {
        throw new Error("unsupported dimensions");
      }
      const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(3, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(3, Math.round(image.naturalHeight * scale));
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("canvas unavailable");
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const analysis = analyzeComposition(ctx.getImageData(0, 0, canvas.width, canvas.height));
      vision.reset();
      if (activeURL.current) URL.revokeObjectURL(activeURL.current);
      activeURL.current = url;
      setPhoto({url, name: file.name, width: image.naturalWidth, height: image.naturalHeight, analysis});
      setGuide("Thirds");
      setShowDetail(true);
    } catch {
      URL.revokeObjectURL(url);
      if (id === request.current) setError("This photo could not be analyzed. Try a smaller, supported image.");
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  function clearPhoto() {
    vision.reset();
    request.current++;
    if (activeURL.current) URL.revokeObjectURL(activeURL.current);
    activeURL.current = null;
    setPhoto(null); setError(""); setLoading(false);
    if (input.current) input.current.value = "";
  }

  const detail = photo?.analysis.contrastCenter;
  const tip = vision.review?.suggestions[vision.index];
  return (
    <main className="shell">
      <header className="header">
        <div className="brand"><span className="brand-mark" aria-hidden="true">⌗</span> frame<span className="brand-period">.</span></div>
        <span className="privacy"><span className="dot"/> {provider ? "Local by default · AI optional" : "On-device analysis"}</span>
      </header>
      <section className="intro">
        <h1>Composition assistant</h1>
        <p>Explore the balance, focal areas and framing of your photo before your next shot.</p>
      </section>
      <div className="workspace">
        <section className="image-panel" aria-label="Photo and composition guides">
          <div className="panel-top">
            <div><h2>Composition</h2><p>{photo ? photo.width + " × " + photo.height + " px" : "Upload a photo to get started"}</p></div>
            {photo && <button className="quiet" onClick={() => input.current?.click()}>Replace photo</button>}
          </div>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void loadFile(f); }} aria-label="Upload photo" />
          {photo ? <>
            <div id="preview" className="preview" style={{ width: `min(${photo.width}px, ${65 * photo.width / photo.height}vh)` }}>
              {/* The blob URL is generated locally, has no remote source, and is revoked when replaced. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img ref={preview} src={photo.url} alt="Your uploaded photograph" />
              <div className="overlay" aria-hidden="true">
                {guide === "Thirds" && <div className="thirds"><i/><i/><i/><i/></div>}
                {guide === "Center" && <div className="center"><i/><i/></div>}
                {guide === "Diagonals" && <svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0 L100 100 M100 0 L0 100" vectorEffect="non-scaling-stroke"/></svg>}
                {showDetail && detail && <span className="focus" style={{left: detail.x * 100 + "%", top: detail.y * 100 + "%"}}/>}
                {tip && vision.visible && <Annotation overlay={tip.overlay} />}
              </div>
            </div>
            <div className="controls">
              <div className="guide-set" aria-label="Composition guide">
                {(["Thirds","Center","Diagonals","None"] as Guide[]).map(g => <button key={g} aria-pressed={guide === g} onClick={() => setGuide(g)}>{g}</button>)}
              </div>
              <label className="toggle"><input type="checkbox" checked={showDetail} onChange={e => setShowDetail(e.target.checked)} disabled={!detail} /> Detail center</label>
            </div>
            <Suggestions vision={vision} />
            <div className="file-row"><span title={photo.name}>{photo.name}</span><button className="quiet" onClick={clearPhoto}>Remove</button></div>
          </> : <button className={"upload " + (dragging ? "dragging" : "")} onClick={() => input.current?.click()} onDragOver={e => {e.preventDefault(); setDragging(true);}} onDragLeave={() => setDragging(false)} onDrop={e => {e.preventDefault();setDragging(false);void loadFile(e.dataTransfer.files[0]);}} disabled={loading}>
            <span className="upload-icon" aria-hidden="true">↑</span>
            <strong>{loading ? "Analyzing photo…" : "Drop your photo here"}</strong>
            <span>or choose a file</span>
            <small>JPEG, PNG or WebP · Up to 20 MB</small>
          </button>}
          {loading && photo && <p role="status" className="status">Analyzing new photo…</p>}
          {error && <p role="alert" className="error">{error}</p>}
        </section>
        <aside className="analysis-panel">
          <div className="panel-top"><div><h2>Composition review</h2><p>{provider ? "Local feedback and optional AI" : "On-device observations"}</p></div><span className="review-mark" aria-hidden="true">✳</span></div>
          {photo ? <>
            <VisionPanel vision={vision} onAnalyze={() => void vision.analyze(preview.current)} />
            <h3 className="local-heading">Local analysis</h3>
            <div className="metric">
              <div><span>Left / right detail</span><strong>{photo.analysis.leftDetail === null ? "Unavailable" : percent(photo.analysis.leftDetail) + " / " + percent(1 - photo.analysis.leftDetail)}</strong></div>
              {photo.analysis.leftDetail !== null && <div className="meter" aria-hidden="true"><span style={{width: percent(photo.analysis.leftDetail)}} /></div>}
              <small>Distribution of local luminance contrast, not an aesthetic score.</small>
            </div>
            <div className="advice">{compositionAdvice(photo.analysis).map(a => <article key={a.title}><div><h3>{a.title}</h3><p>{a.observation}</p><p className="action">{a.action}</p></div></article>)}</div>
          </> : <div className="empty-review"><span aria-hidden="true">◫</span><h3>No photo selected</h3><p>Your photo will be evaluated for detail placement, visual balance, and tonal separation.</p></div>}
          <div className="note">The detail center estimates contrast and may differ from your intended subject. Composition guides are optional.</div>
        </aside>
      </div>
      <footer>Frame <span>·</span> Composition study</footer>
    </main>
  );
}
