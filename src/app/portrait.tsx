import Link from "next/link";
import { useImperativeHandle, useRef, useState, type Ref } from "react";
import { gearText } from "../lib/brief";
import {
  body, figures, portraitStyles, type BodyPart, type Figure, type FigureName, type Mode, type PortraitBrief,
  type PortraitStyle, type Seed,
} from "../lib/poses";
import type { Critique, Plan, Portrait as Result, Pose } from "../lib/portrait";
import { Areas, BriefForm, capital, ShotSettings, Tag, useGear } from "./notes";
import { PhotoFrame, PhotoPanel, usePhoto } from "./photo";
import { ConsentForm, useAnalysis } from "./request";
import type { Handoff } from "./scout";
import { Inspector } from "./ui";
import { Annotation } from "./vision";

type Layer = "poses" | "composition";
type Pick = { layer: Layer; index: number };
const first: Pick = { layer: "poses", index: 0 };
const parts = Object.keys(body) as BodyPart[];

/** A drawing from the fixed library in lib/poses, never a trace of the person in a photo. */
function PoseFigure({ name, className }: { name: FigureName; className: string }) {
  const { view, head, arms, legs, waist, prop, scale = 1 }: Figure = figures[name];
  const line = (points: [number, number][]) => "M" + points.map(point => point.join(" ")).join("L");
  const [left, right] = arms.map(arm => arm[0]);
  const [hipLeft, hipRight] = waist ?? legs!.map(leg => leg[0]);
  const neck: [number, number] = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  return <svg className={className} viewBox={view.join(" ")} preserveAspectRatio="xMidYMax meet" aria-hidden="true">
    {prop && <path className="prop" d={prop} />}
    <g strokeWidth={9 * scale}>
      {legs?.map((leg, i) => <path key={i} d={line(leg)} />)}
      <path className="torso" d={line([left, right, hipRight, hipLeft]) + "Z"} />
      <path d={line([head, neck])} />
      {arms.map((arm, i) => <path key={i} className="arm" d={line(arm)} strokeWidth={7 * scale} />)}
    </g>
    <ellipse cx={head[0]} cy={head[1]} rx={10 * scale} ry={12.5 * scale} />
  </svg>;
}

const camera = {
  placement: "Subject placement",
  position: "Camera position",
  angle: "Shooting angle",
  framing: "Framing",
  light: "Lighting",
} as const;

function PoseNotes({ pose, brief }: { pose: Pose; brief: PortraitBrief }) {
  return <>
    <p className="kicker"><Tag claim="suggested" /> {capital(pose.style)}</p>
    <h3>{pose.title}</h3>
    <p>{pose.idea}</p>
    <figure className="pose">
      <PoseFigure name={pose.diagram} className="figure" />
      <figcaption>
        <strong>{figures[pose.diagram].name}</strong>
        Generic illustration, not detected from your photo. Follow the written directions where they differ.
      </figcaption>
    </figure>
    <dl className="directions">{parts.map(part =>
      <div key={part}><dt>{body[part]}</dt><dd>{pose.body[part]}</dd></div>)}
    </dl>
    <h4>Camera and light</h4>
    <dl className="directions">{(Object.keys(camera) as (keyof typeof camera)[]).map(key =>
      <div key={key}><dt>{camera[key]}</dt><dd>{pose[key]}</dd></div>)}
    </dl>
    <div className="evidence">
      <p><Tag claim="observed" /> {pose.observed}</p>
      <p><Tag claim="inferred" /> {pose.verify}</p>
    </div>
    <ShotSettings settings={pose.settings} gear={brief} />
  </>;
}

function Recommendations({ result, brief, pick, onPick, visible, onShow }: {
  result: Plan | Critique; brief: PortraitBrief; pick: Pick; onPick: (pick: Pick) => void;
  visible: boolean; onShow: (visible: boolean) => void;
}) {
  const changes = result.status === "review" ? result.composition : [];
  const names = pick.layer === "poses"
    ? result.poses.map(pose => [pose.style, pose.title]) : changes.map(({ overlay, change }) => [overlay.kind, change]);
  return <section className="suggestions scout-notes">
    <div className="layer-bar">
      <div className="layers" role="group" aria-label="Recommendations">
        <button aria-pressed={pick.layer === "poses"} onClick={() => onPick(first)}>Poses <span>{result.poses.length}</span></button>
        {changes.length > 0 && <button aria-pressed={pick.layer === "composition"} onClick={() => onPick({ layer: "composition", index: 0 })}>Composition <span>{changes.length}</span></button>}
      </div>
      <button className="quiet" onClick={() => onShow(!visible)}>{visible ? "Hide" : "Show"} overlay</button>
    </div>
    <div className="guide-set" role="group" aria-label={pick.layer === "poses" ? "Poses" : "Composition changes"}>
      {names.map(([kind, name], index) =>
        <button key={index} title={name} aria-label={`${index + 1}. ${name}`} aria-pressed={pick.index === index} onClick={() => onPick({ ...pick, index })}>
          {index + 1} · {kind}
        </button>)}
    </div>
    <div aria-live="polite">
      {pick.layer === "poses" ? <PoseNotes pose={result.poses[pick.index]} brief={brief} /> : <>
        <p className="kicker"><Tag claim="suggested" /> Composition</p>
        <h3>{changes[pick.index].change}</h3>
        <p>{changes[pick.index].why}</p>
        <p><strong>Try this</strong> {changes[pick.index].how}</p>
      </>}
    </div>
  </section>;
}

function Reading({ critique }: { critique: Critique }) {
  return <>
    <h4>What works</h4>
    <ul>{critique.strengths.map((strength, i) => <li key={i}>{strength}</li>)}</ul>
    <h4>Pose in this photo</h4>
    <dl className="reading">{parts.map(part => {
      const { observed, suggestion } = critique.reading[part];
      return <div key={part}>
        <dt>{body[part]}</dt>
        <dd>{observed ? <><Tag claim="observed" /> {observed}</> : "Not clearly visible in this photo."}</dd>
        <dd><Tag claim="suggested" /> {suggestion}</dd>
      </div>;
    })}</dl>
  </>;
}

function Summary({ result, brief, photoId, onAgain }: {
  result: Plan | Critique; brief: PortraitBrief; photoId: string; onAgain: () => void;
}) {
  const gear = gearText(brief);
  return <section className="vision scene">
    <h3>{result.status === "plan" ? "The setting" : "The portrait"}</h3>
    <p role="status">{result.poses.length} poses ready. <a href={"#" + photoId}>View on photo</a></p>
    <p><Tag claim="observed" /> {result.summary}</p>
    {result.status === "review" && <Reading critique={result} />}
    <h4>Light</h4>
    <p><Tag claim="observed" /> {result.light.observed}</p>
    <p><Tag claim="inferred" /> {result.light.inferred}</p>
    <h4>What this photo cannot show</h4>
    <ul>{result.unknowns.map((unknown, i) => <li key={i}>{unknown}</li>)}</ul>
    <p className="fine">Brief: {brief.styles.length ? brief.styles.join(", ") : "any style"}{gear && " · " + gear}{brief.seed && " · from Scout"}</p>
    <button className="quiet again" onClick={onAgain}>Change brief and try again</button>
  </section>;
}

type Shared = {
  provider: string | null;
  styles: PortraitStyle[]; onStyles: (styles: PortraitStyle[]) => void;
  fields: ReturnType<typeof useGear>;
};
export type PortraitActions = { receive: (handoff: Handoff) => void };

function Director({ mode, provider, styles, onStyles, fields, ref }: Shared & { mode: Mode; ref?: Ref<PortraitActions> }) {
  const request = useAnalysis<Result>(provider, "/api/portrait", 105_000);
  const { result, status } = request;
  const preview = useRef<HTMLImageElement>(null);
  const [seed, setSeed] = useState<Seed | null>(null);
  // Both modes share the form, so keep the brief that produced these results.
  const [sent, setSent] = useState<PortraitBrief | null>(null);
  const [pick, setPick] = useState(first);
  const [visible, show] = useState(true);
  const planning = mode === "plan";
  const photoId = "portrait-" + mode;

  function restart() {
    request.reset();
    setPick(first);
    show(true);
  }
  function reset() {
    restart();
    setSeed(null);
  }
  const source = usePhoto(reset, reset);
  const { photo } = source;

  useImperativeHandle(ref, () => ({
    async receive({ photo, shot: { title, idea, position, placement, area } }) {
      if (await source.load(photo.file)) setSeed({ title, idea, position, placement, area });
    },
  }));

  function choose(next: Pick) {
    setPick(next);
    show(true);
  }
  function send() {
    const brief: PortraitBrief = { mode, styles, ...fields.gear, seed };
    setSent(brief);
    void request.send(preview.current, { "X-Frame-Brief": encodeURIComponent(JSON.stringify(brief)) });
  }

  const form = <BriefForm legend="Portrait style" styles={portraitStyles} chosen={styles} onChoose={onStyles} fields={fields} />;
  const unavailable = <p className="unavailable">AI portrait direction is unavailable on this server. Your photo stays on this device. <Link href="/">Try local composition</Link></p>;
  const ready = result && result.status !== "no-person" ? result : null;
  const change = ready?.status === "review" && pick.layer === "composition" ? ready.composition[pick.index] : null;
  return <div className={photo ? "workspace" : "landing"}>
    <PhotoPanel source={source} intro={mode} label={planning ? "Environment photo and pose ideas" : "Portrait and recommendations"}
      onboarding={provider ? <details className="prepare"><summary>Set style and gear</summary>{form}</details> : unavailable}
      frame={photo && <PhotoFrame photo={photo} ref={preview} id={photoId} alt={planning ? "Your portrait location" : "Your portrait"}>
        {!result && seed && <Annotation overlay={{ kind: "region", ...seed.area }} />}
        {ready && visible && (change ? <Annotation overlay={change.overlay} />
          : <Areas layer="shots" selected={pick.index} onSelect={index => choose({ layer: "poses", index })}
            items={ready.poses.map(pose => ({ name: "Suggested placement: " + pose.title, area: pose.area }))}>
            {/* Never draw a figure over a real person, where it could pass for detected landmarks. */}
            {planning && <PoseFigure name={ready.poses[pick.index].diagram} className="figure ghost" />}
          </Areas>)}
      </PhotoFrame>}>
      {ready && visible && !change && <p className="overlay-note">{planning
        ? "Dashed areas and the figure are illustrative placements, not people in your photo."
        : "Dashed areas are suggested placements, not detected body positions."}</p>}
    </PhotoPanel>
    {photo && <Inspector key={photo.url} title={ready ? "Direction" : planning ? "Portrait brief" : "Review brief"}>
      {!provider ? unavailable : ready && sent ? <>
        <Recommendations result={ready} brief={sent} pick={pick} onPick={choose} visible={visible} onShow={show} />
        <Summary result={ready} brief={sent} photoId={photoId} onAgain={restart} />
      </> : result?.status === "no-person" ? <section className="vision">
        <h3>No portrait to review</h3>
        <p>{result.note}</p>
        <p>Choose a photo where the person is easy to see, or use Plan a portrait for a location.</p>
        <button className="quiet again" onClick={restart}>Try this photo again</button>
      </section> : status === "busy" ? <section className="vision">
        <p role="status">{planning ? "Planning poses…" : "Reviewing the portrait…"}</p>
        <button className="quiet" onClick={request.reset}>Cancel</button>
      </section> : <>
        {seed && <section className="vision seed">
          <p className="fine">From Scout</p>
          <h3>{seed.title}</h3>
          <p>{seed.idea}</p>
          <button className="quiet again" onClick={() => setSeed(null)}>Plan without this shot</button>
        </section>}
        {form}
        <section className="vision">
          <ConsentForm request={request} onSend={send} disabled={fields.invalid}
            agreement={planning ? "I agree to send this photo and brief for one AI plan." : "I agree to send this photo and brief for one AI review, and anyone in it is OK with that."}
            action={planning ? "Plan poses" : "Review this portrait"}
            failure={(planning ? "Planning" : "The review") + " failed. Your brief is saved. Check consent to try again."}>
            Frame sends a resized JPEG without original metadata, plus this brief{seed && " and the Scout shot"}, through this server to <strong>{provider}</strong>. Frame keeps no copy. Provider retention policies apply.
          </ConsentForm>
        </section>
      </>}
      <div className="note">AI can misread a photo. Adapt every pose to what is comfortable and safe for the person.</div>
    </Inspector>}
  </div>;
}

export function Portrait({ provider, ref }: { provider: string | null; ref: Ref<PortraitActions> }) {
  const [mode, setMode] = useState<Mode>("plan");
  const [styles, setStyles] = useState<PortraitStyle[]>([]);
  const fields = useGear();
  const plan = useRef<PortraitActions>(null);
  useImperativeHandle(ref, () => ({
    receive(handoff) {
      setMode("plan");
      if (handoff.camera.trim()) fields.setCamera(handoff.camera);
      if (handoff.focal.some(value => value.trim())) fields.setFocal(handoff.focal);
      plan.current?.receive(handoff);
    },
  }));
  const shared = { provider, styles, onStyles: setStyles, fields };
  return <div className="portrait">
    <div className="modes" role="group" aria-label="Portrait mode">
      <button aria-pressed={mode === "plan"} onClick={() => setMode("plan")}>Plan a portrait</button>
      <button aria-pressed={mode === "review"} onClick={() => setMode("review")}>Review a portrait</button>
    </div>
    <div hidden={mode !== "plan"}><Director mode="plan" ref={plan} {...shared} /></div>
    <div hidden={mode !== "review"}><Director mode="review" {...shared} /></div>
  </div>;
}
