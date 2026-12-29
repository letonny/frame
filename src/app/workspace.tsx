import { useRef, useState } from "react";
import { analyzeComposition, compositionAdvice, type CompositionResult } from "@/lib/composition";
import { Annotation, Suggestions, useVision, VisionPanel } from "./vision";
import { Grid, GuidePicker, type Guide } from "./guides";
import { PhotoFrame, PhotoPanel, usePhoto } from "./photo";
import { Studio, type StudioActions } from "./studio";
import { Inspector } from "./ui";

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
  return <div className={photo ? "workspace" : "landing"}>
    <PhotoPanel source={source} label="Photo and composition guides"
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
    </PhotoPanel>
    {analysis && photo && <Inspector key={photo.url} title="Composition review">
        <Suggestions vision={vision} onEdit={() => tip && studio.current?.apply(tip)} />
        <VisionPanel vision={vision} onAnalyze={() => void vision.analyze(preview.current)} />
        <h3 className="local-heading">Local analysis</h3>
        <div className="metric">
          <div><span>Left / right detail</span><strong>{analysis.leftDetail === null ? "Unavailable" : percent(analysis.leftDetail) + " / " + percent(1 - analysis.leftDetail)}</strong></div>
          {analysis.leftDetail !== null && <div className="meter" aria-hidden="true"><span style={{width: percent(analysis.leftDetail)}} /></div>}
          <small>Based on luminance contrast. The detail center may differ from your intended subject.</small>
        </div>
        <div className="advice">{compositionAdvice(analysis).map(a => <article key={a.title}><div><h3>{a.title}</h3><p>{a.observation}</p><p className="action">{a.action}</p></div></article>)}</div>
    </Inspector>}
  </div>;
}
