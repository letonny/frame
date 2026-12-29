import Link from "next/link";
import { useRef, useState } from "react";
import { gearText, kinds, styles, type Brief, type Kind, type Style } from "../lib/brief";
import type { Scout as Scouting, Shot } from "../lib/scout";
import { Areas, BriefForm, capital, ShotSettings, Tag, useGear } from "./notes";
import { PhotoFrame, PhotoPanel, usePhoto, type Photo } from "./photo";
import { ConsentForm, useAnalysis } from "./request";
import { Icon, Inspector } from "./ui";

type Layer = "shots" | "features";
type Pick = { layer: Layer; index: number };
/** Everything Portrait needs to carry on from a shot. */
export type Handoff = { photo: Photo; shot: Shot; camera: string; focal: [string, string] };
const first: Pick = { layer: "shots", index: 0 };
const singular: Record<Kind, string> = {
  subject: "Subject", background: "Background", texture: "Texture", architecture: "Architecture", light: "Light",
};
const directions = {
  position: "Camera position",
  angle: "Shooting angle",
  placement: "Subject placement",
  framing: "Framing",
  light: "Lighting",
} as const;

function ShotNotes({ shot, scouting, brief, onPick, onPortrait }: {
  shot: Shot; scouting: Scouting; brief: Brief; onPick: (pick: Pick) => void; onPortrait: (shot: Shot) => void;
}) {
  return <>
    <p className="kicker"><Tag claim="suggested" /> {capital(shot.style)}</p>
    <h3>{shot.title}</h3>
    <p>{shot.idea}</p>
    {shot.style === "portrait" && <button className="edit-link" onClick={() => onPortrait(shot)}>Plan poses for this shot<Icon name="arrow" size={16}/></button>}
    <dl className="directions">{(Object.keys(directions) as (keyof typeof directions)[]).map(key =>
      <div key={key}><dt>{directions[key]}</dt><dd>{shot[key]}</dd></div>
    )}</dl>
    <div className="evidence">
      <p><Tag claim="observed" /> Built on details in your photo</p>
      <div className="guide-set">{shot.basedOn.map(number =>
        <button key={number} onClick={() => onPick({ layer: "features", index: number - 1 })}>
          {number} · {scouting.features[number - 1].label}
        </button>)}
      </div>
    </div>
    <p><Tag claim="inferred" /> {shot.verify}</p>
    <ShotSettings settings={shot.settings} gear={brief} />
  </>;
}

function ScoutNotes({ scouting, brief, pick, onPick, visible, onShow, onPortrait }: {
  scouting: Scouting; brief: Brief; pick: Pick; onPick: (pick: Pick) => void;
  visible: boolean; onShow: (visible: boolean) => void; onPortrait: (shot: Shot) => void;
}) {
  const { shots, features } = scouting;
  const feature = features[pick.index];
  const names = pick.layer === "shots" ? shots.map(shot => [shot.style, shot.title]) : features.map(f => [f.kind, f.label]);
  return <section className={"suggestions scout-notes " + pick.layer}>
    <div className="layer-bar">
      <div className="layers" role="group" aria-label="Annotation layer">
        <button aria-pressed={pick.layer === "shots"} onClick={() => onPick(first)}>Shot ideas <span>{shots.length}</span></button>
        <button aria-pressed={pick.layer === "features"} onClick={() => onPick({ layer: "features", index: 0 })}>Scene details <span>{features.length}</span></button>
      </div>
      <button className="quiet" onClick={() => onShow(!visible)}>{visible ? "Hide" : "Show"} areas</button>
    </div>
    <div className="guide-set" role="group" aria-label={pick.layer === "shots" ? "Shot ideas" : "Scene details"}>
      {names.map(([kind, name], index) =>
        <button key={index} title={name} aria-label={`${index + 1}. ${name}`} aria-pressed={pick.index === index} onClick={() => onPick({ ...pick, index })}>
          {index + 1} · {kind}
        </button>)}
    </div>
    <div aria-live="polite">
      {pick.layer === "shots"
        ? <ShotNotes shot={shots[pick.index]} scouting={scouting} brief={brief} onPick={onPick} onPortrait={onPortrait} />
        : <>
          <p className="kicker">{singular[feature.kind]}</p>
          <h3>{feature.label}</h3>
          <p><Tag claim="observed" /> {feature.observed}</p>
          <p><Tag claim="inferred" /> {feature.potential}</p>
        </>}
    </div>
  </section>;
}

function SceneSummary({ scouting, brief, onAgain }: { scouting: Scouting; brief: Brief; onAgain: () => void }) {
  const { scene, shots, features, unknowns } = scouting;
  const missing = (Object.keys(kinds) as Kind[]).filter(kind => !features.some(feature => feature.kind === kind));
  const gear = gearText(brief);
  return <section className="vision scene">
    <h3>What the scout found</h3>
    <p role="status">{shots.length} shot ideas from {features.length} visible details. <a href="#scout-photo">View on photo</a></p>
    <p><Tag claim="observed" /> {scene.summary}</p>
    <h4>Light</h4>
    <p><Tag claim="observed" /> {scene.light.observed}</p>
    <p><Tag claim="inferred" /> {scene.light.inferred}</p>
    <h4>What this photo cannot show</h4>
    <ul>{unknowns.map((unknown, i) => <li key={i}>{unknown}</li>)}</ul>
    {missing.length > 0 && <p className="fine">Nothing called out for: {missing.map(kind => kinds[kind].toLowerCase()).join(", ")}.</p>}
    <p className="fine">Brief: {brief.styles.length ? brief.styles.join(", ") : "any style"}{gear && " · " + gear}</p>
    <button className="quiet again" onClick={onAgain}>Change brief and scout again</button>
  </section>;
}

export function Scout({ provider, onPortrait }: { provider: string | null; onPortrait: (handoff: Handoff) => void }) {
  const request = useAnalysis<Scouting>(provider, "/api/scout", 90_000);
  const { result, status } = request;
  const preview = useRef<HTMLImageElement>(null);
  const [chosen, setChosen] = useState<Style[]>([]);
  const fields = useGear();
  const [pick, setPick] = useState(first);
  const [visible, show] = useState(true);

  function reset() {
    request.reset();
    setPick(first);
    show(true);
  }
  function choose(next: Pick) {
    setPick(next);
    show(true);
  }
  const source = usePhoto(reset, reset);

  // The form is hidden while a request runs and while results show, so this always matches what was sent.
  const brief: Brief = { styles: chosen, ...fields.gear };

  function send() {
    void request.send(preview.current, { "X-Frame-Brief": encodeURIComponent(JSON.stringify(brief)) });
  }

  const areas = !result ? [] : pick.layer === "shots"
    ? result.shots.map(shot => ({ name: "Shot idea: " + shot.title, area: shot.area }))
    : result.features.map(feature => ({ name: "Scene detail: " + feature.label, area: feature.area }));
  const form = <BriefForm legend="Photography style" styles={styles} chosen={chosen} onChoose={setChosen} fields={fields} />;
  const unavailable = <p className="unavailable">AI scouting is unavailable on this server. Your photo stays on this device. <Link href="/">Try local composition</Link></p>;
  return <div className={source.photo ? "workspace" : "landing"}>
    <PhotoPanel source={source} intro="scout" label="Location photo and shot ideas"
      onboarding={provider ? <details className="prepare"><summary>Set style and gear</summary>{form}</details> : unavailable}
      frame={source.photo && <PhotoFrame photo={source.photo} ref={preview} id="scout-photo" alt="Your surroundings">
        {result && visible && <Areas items={areas} layer={pick.layer} selected={pick.index} onSelect={index => choose({ ...pick, index })} />}
      </PhotoFrame>} />
    {source.photo && <Inspector key={source.photo.url} title={result ? "Location notes" : "Scouting brief"}>
      {!provider ? unavailable : result ? <>
        <ScoutNotes scouting={result} brief={brief} pick={pick} onPick={choose} visible={visible} onShow={show}
          onPortrait={shot => onPortrait({ photo: source.photo!, shot, camera: fields.camera, focal: fields.focal })} />
        <SceneSummary scouting={result} brief={brief} onAgain={reset} />
      </>
      : status === "busy" ? <section className="vision">
        <p role="status">Scouting your location…</p>
        <button className="quiet" onClick={request.reset}>Cancel scouting</button>
      </section> : <>
        {form}
        <section className="vision">
          <ConsentForm request={request} agreement="I agree to send this photo and brief for one AI scout." action="Scout this location" disabled={fields.invalid} onSend={send}
            failure="Scouting failed. Your brief is saved. Check consent to try again.">
            Frame sends a resized JPEG without original metadata, plus this brief, through this server to <strong>{provider}</strong>. Frame keeps no copy. Provider retention policies apply.
          </ConsentForm>
        </section>
      </>}
      <div className="note">AI can misread a scene. It only sees this photo, so confirm access, safety and light on location.</div>
    </Inspector>}
  </div>;
}
