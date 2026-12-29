import { useRef, useState } from "react";
import { analyzeComposition, compositionAdvice, type CompositionResult } from "@/lib/composition";
import { Annotation, Suggestions, useVision, VisionPanel } from "./vision";
import { Grid, GuidePicker, type Guide } from "./guides";
import { PhotoFrame, PhotoPanel, usePhoto } from "./photo";
import { Studio, type StudioActions } from "./studio";

const percent = (n: number) => Math.round(n * 100) + "%";

function analyze(image: HTMLImageElement) {
  const scale = Math.min(1, 256 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(3, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(3, Math.round(image.naturalHeight * scale));
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("canvas unavailable");
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return analyzeComposition(ctx.getImageData(0, 0, canvas.width, canvas.height));
}

export default function Workspace({ provider }: { provider: string | null }) {
  const vision = useVision(provider);
  const preview = useRef<HTMLImageElement>(null);
  const studio = useRef<StudioActions>(null);
  const [analysis, setAnalysis] = useState<CompositionResult | null>(null);
  const [guide, setGuide] = useState<Guide>("Thirds");
  const [showDetail, setShowDetail] = useState(true);
  const source = usePhoto(image => {
    setAnalysis(analyze(image));
    vision.reset();
    setGuide("Thirds");
    setShowDetail(true);
  }, () => {
    setAnalysis(null);
    vision.reset();
  });
  const { photo } = source;

  const detail = analysis?.contrastCenter;
  const tip = vision.review?.suggestions[vision.index];
  return <div className="workspace">
    <PhotoPanel source={source} title="Composition" label="Photo and composition guides" prompt="Drop your photo here"
      actions={photo && <Studio key={photo.url} ref={studio} photo={photo} review={vision.review} selected={tip} />}
      frame={photo && <PhotoFrame photo={photo} ref={preview} id="preview" alt="Your uploaded photograph">
        <div className="overlay" aria-hidden="true">
          <Grid guide={guide} />
          {showDetail && detail && <span className="focus" style={{left: detail.x * 100 + "%", top: detail.y * 100 + "%"}}/>}
          {tip && vision.visible && <Annotation overlay={tip.overlay} />}
        </div>
      </PhotoFrame>}>
      <div className="controls">
        <GuidePicker guide={guide} onChange={setGuide} />
        <label className="toggle"><input type="checkbox" checked={showDetail} onChange={e => setShowDetail(e.target.checked)} disabled={!detail} /> Detail center</label>
      </div>
      <Suggestions vision={vision} onEdit={() => tip && studio.current?.apply(tip)} />
    </PhotoPanel>
    <aside className="analysis-panel">
      <div className="panel-top"><div><h2>Composition review</h2><p>{provider ? "Local feedback and optional AI" : "On-device observations"}</p></div><span className="review-mark" aria-hidden="true">✳</span></div>
      {analysis ? <>
        <VisionPanel vision={vision} onAnalyze={() => void vision.analyze(preview.current)} />
        <h3 className="local-heading">Local analysis</h3>
        <div className="metric">
          <div><span>Left / right detail</span><strong>{analysis.leftDetail === null ? "Unavailable" : percent(analysis.leftDetail) + " / " + percent(1 - analysis.leftDetail)}</strong></div>
          {analysis.leftDetail !== null && <div className="meter" aria-hidden="true"><span style={{width: percent(analysis.leftDetail)}} /></div>}
          <small>Distribution of local luminance contrast, not an aesthetic score.</small>
        </div>
        <div className="advice">{compositionAdvice(analysis).map(a => <article key={a.title}><div><h3>{a.title}</h3><p>{a.observation}</p><p className="action">{a.action}</p></div></article>)}</div>
      </> : <div className="empty-review"><span aria-hidden="true">◫</span><h3>No photo selected</h3><p>Your photo will be evaluated for detail placement, visual balance, and tonal separation.</p></div>}
      <div className="note">The detail center estimates contrast and may differ from your intended subject. Composition guides are optional.</div>
    </aside>
  </div>;
}
