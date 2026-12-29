import { useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type Ref, type PointerEvent } from "react";
import { Icon } from "./ui";
import { Grid, GuidePicker, type Guide } from "./guides";
import type { Review } from "../lib/review";
import {
  drag, fromSuggestion, geometry, original, oriented, ratios, render, rotate, sameFrame, setRatio,
  type Edit, type Handle, type Size, type Tip,
} from "../lib/studio";

type Source = Size & { image: HTMLImageElement; name: string };
export type StudioActions = { apply: (tip: Tip) => void };
type Props = { ref: Ref<StudioActions>; photo: Source; review: Review | null; selected?: Tip };

function Picture({ photo, edit, label }: { photo: Source; edit: Edit; label: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    render(canvas.current!, photo.image, edit, 1440);
  }, [photo, edit]);
  return <canvas ref={canvas} aria-label={label} />;
}

type Gesture = { pointer: number; x: number; y: number; handle: Handle; start: Edit; bounds: DOMRect };
const arrows: Record<string, [number, number]> = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
};

function CropSurface({ photo, edit, guide, change }: {
  photo: Source; edit: Edit; guide: Guide; change: (next: Edit, before?: Edit | null) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const size = oriented(photo, edit.turns);
  const { angle, turns } = edit;
  const surface = useMemo(() => ({ ...original, angle, turns }), [angle, turns]);
  const { x, y, w, h } = edit.crop;

  function start(e: PointerEvent, handle: Handle) {
    if (gesture.current || e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { pointer: e.pointerId, x: e.clientX, y: e.clientY, handle, start: edit,
      bounds: frame.current!.getBoundingClientRect() };
  }

  function update(e: PointerEvent, done: boolean) {
    const g = gesture.current;
    if (!g || g.pointer !== e.pointerId) return;
    const dx = (e.clientX - g.x) / g.bounds.width, dy = (e.clientY - g.y) / g.bounds.height;
    if (done) gesture.current = null;
    change(drag(g.start, g.handle, dx, dy, size), done ? g.start : null);
  }

  return <div className="crop-surface" ref={frame} style={{ width: frameWidth(size) }}>
    <Picture photo={photo} edit={surface} label="Crop workspace" />
    <div className="selection" style={{ left: x*100+"%", top: y*100+"%", width: w*100+"%", height: h*100+"%" }}>
      <div className="overlay" aria-hidden="true"><Grid guide={guide}/></div>
      {(["move", "nw", "ne", "sw", "se"] as const).map(handle =>
        <button key={handle} className={"grip " + handle}
          aria-label={handle === "move" ? "Move crop" : "Resize crop " + handle.toUpperCase()}
          onPointerDown={e => start(e, handle)} onPointerMove={e => update(e, false)}
          onPointerUp={e => update(e, true)}
          onLostPointerCapture={() => {
            if (gesture.current) change(gesture.current.start, null);
            gesture.current = null;
          }}
          onKeyDown={e => {
            const step = arrows[e.key];
            if (!step) return;
            e.preventDefault();
            const n = e.shiftKey ? 10 : 1;
            change(drag(edit, handle, step[0] * n / size.width, step[1] * n / size.height, size));
          }}
        />)}
    </div>
  </div>;
}

function frameWidth(size: Size) {
  return "min(100%, calc(var(--stage) * " + size.width / size.height + "))";
}

function Export({ photo, edit }: { photo: Source; edit: Edit }) {
  const [status, setStatus] = useState<"idle" | "busy" | "error">("idle");
  async function save() {
    const canvas = document.createElement("canvas");
    setStatus("busy");
    try {
      render(canvas, photo.image, edit);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Export failed");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = photo.name.replace(/\.[^.]+$/, "") + "-frame.png";
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
      setStatus("idle");
    } catch {
      setStatus("error");
    } finally {
      canvas.width = canvas.height = 0;
    }
  }
  return <>
    <button className="primary" disabled={status === "busy"} onClick={save}>
      <Icon name="export"/>{status === "busy" ? "Exporting…" : "Export PNG"}
    </button>
    {status === "error" && <span role="alert">Export failed. Try a smaller crop.</span>}
  </>;
}

export function Studio({ ref, photo, review, selected }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [compare, setCompare] = useState(false);
  const [guide, setGuide] = useState<Guide>("Thirds");
  const [edit, setEdit] = useState(original);
  const [history, setHistory] = useState<Edit[]>([]);
  const openedReview = useRef<Review | null>(null);
  const sliderStart = useRef<Edit | null>(null);
  const crops = review?.suggestions.filter(tip => tip.overlay.kind === "crop") ?? [];
  const { output } = geometry(photo, edit);
  const tip = edit.suggestion;
  const recommended = tip && sameFrame(edit, fromSuggestion(tip));

  // A null baseline is a live gesture preview. Only commit once on release.
  function change(next: Edit, before: Edit | null = edit) {
    if (before && (before.ratio !== next.ratio || before.suggestion !== next.suggestion || !sameFrame(before, next))) {
      setHistory(past => [...past.slice(-49), before]);
    }
    setEdit(next);
  }

  function apply(suggestion: Tip) {
    change(fromSuggestion(suggestion));
    setCompare(false);
  }

  function launch(suggestion?: Tip) {
    // On re-entry, preserve even an explicit undo back to the original.
    if (!suggestion && review !== openedReview.current && edit === original && !history.length) {
      suggestion = selected?.overlay.kind === "crop" ? selected : crops[0];
    }
    openedReview.current = review;
    if (suggestion) apply(suggestion);
    setOpen(true);
    dialog.current!.showModal();
  }
  useImperativeHandle(ref, () => ({ apply: launch }));

  function finishSlider() {
    if (sliderStart.current) change(edit, sliderStart.current);
    sliderStart.current = null;
  }

  return <>
    <button className="studio-launch" onClick={() => launch()}><Icon name="crop"/>Open studio</button>
    <dialog className="studio" aria-label="Composition studio" ref={dialog} onClose={() => {
      sliderStart.current = null;
      setOpen(false);
    }}>
      {open && <div className="studio-inner">
        <header className="studio-bar">
          <button className="back" onClick={() => dialog.current?.close()}><Icon name="arrow"/>Review</button>
          <h2>Composition studio</h2>
          <div className="studio-tools">
            <button disabled={!history.length} onClick={() => {
              setEdit(history[history.length - 1]);
              setHistory(history.slice(0, -1));
            }}><Icon name="undo"/>Undo</button>
            <button disabled={edit === original} onClick={() => change(original)}><Icon name="reset"/>Reset</button>
            <Export photo={photo} edit={edit} />
          </div>
        </header>
        <div className={"studio-views" + (compare ? " comparing" : "")}>
          <section>
            <div className="view-title">
              <div className="guide-set" role="group" aria-label="Source view">
                <button aria-pressed={!compare} onClick={() => setCompare(false)}>Edit crop</button>
                <button aria-pressed={compare} onClick={() => setCompare(true)}>Compare original</button>
              </div>
              <span>{photo.width} × {photo.height}</span>
            </div>
            <div className="stage">
              {compare ? <div style={{ width: frameWidth(photo) }}>
                <Picture photo={photo} edit={original} label="Original photograph" />
              </div> : <CropSurface photo={photo} edit={edit} guide={guide} change={change} />}
            </div>
          </section>
          <section>
            <div className="view-title">
              <h3>{recommended ? "Recommended crop" : "Your composition"}</h3>
              <span>{output.width} × {output.height} px</span>
            </div>
            <div className="stage">
              <div style={{ width: frameWidth(output) }}>
                <Picture photo={photo} edit={edit} label="Export preview" />
              </div>
            </div>
          </section>
        </div>
        <div className="studio-settings">
          <div>
            <div className="setting"><h3>Aspect</h3>
              <div className="guide-set" role="group" aria-label="Aspect ratio">
                {ratios.map(r => <button key={r} aria-pressed={r === edit.ratio} onClick={() =>
                  change(setRatio(edit, r, oriented(photo, edit.turns)))}>{r}</button>)}
              </div>
            </div>
            <div className="setting"><h3>Guides</h3>
              <GuidePicker guide={guide} onChange={g => { setGuide(g); setCompare(false); }} />
            </div>
          </div>
          <div>
            <div className="setting"><h3>Rotate</h3>
              <div className="guide-set">
                <button aria-label="Rotate left 90 degrees" onClick={() => change(rotate(edit, -1))}><Icon name="reset"/>90°</button>
                <button aria-label="Rotate right 90 degrees" onClick={() => change(rotate(edit, 1))}><Icon name="reset"/>90°</button>
              </div>
            </div>
            <div className="setting">
              <label htmlFor="angle">Straighten</label>
              <input id="angle" type="range" min="-15" max="15" step="0.1" value={edit.angle}
                onPointerDown={e => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  sliderStart.current = edit;
                }}
                onChange={e => change({ ...edit, angle: Number(e.target.value) }, sliderStart.current ? null : edit)}
                onLostPointerCapture={finishSlider} onPointerUp={finishSlider} onBlur={finishSlider}/>
              <button className="degrees" aria-label="Clear straightening" onClick={() => change({ ...edit, angle: 0 })}>{edit.angle.toFixed(1)}°</button>
            </div>
          </div>
        </div>
        <div className="studio-notes">
          {crops.length > 0 && <div className="guide-set" role="group" aria-label="AI crop suggestions">
            {crops.map((c, i) => <button key={i} aria-pressed={!!recommended && tip === c} onClick={() => apply(c)}>
              {i + 1} · {c.change}
            </button>)}
          </div>}
          {tip && <p><strong>{recommended ? "Suggested crop" : "Starting suggestion"}</strong> {tip.why} {tip.how}</p>}
          <p>{compare ? "Choose Edit crop to adjust the frame." : "Drag a corner to resize or the inside to move. Arrow keys fine-tune the selected control."} Export saves a new file.</p>
        </div>
      </div>}
    </dialog>
  </>;
}
