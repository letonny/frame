import Link from "next/link";
import { useRef, useState, type CSSProperties } from "react";
import {
  focalText, gearText, kinds, maxCamera, parseLens, styles, type Brief, type Kind, type Style,
} from "../lib/brief";
import type { Area, Scout as Scouting, Shot } from "../lib/scout";
import { PhotoFrame, PhotoPanel, usePhoto } from "./photo";
import { ConsentForm, useAnalysis } from "./request";

type Layer = "shots" | "features";
type Pick = { layer: Layer; index: number };
type Claim = "observed" | "inferred" | "suggested";
const first: Pick = { layer: "shots", index: 0 };
const singular: Record<Kind, string> = {
  subject: "Subject", background: "Background", texture: "Texture", architecture: "Architecture", light: "Light",
};
const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

function Tag({ claim }: { claim: Claim }) {
  return <span className={"tag " + claim}>{capital(claim)}</span>;
}

const size = ({ x1, y1, x2, y2 }: Area) => (x2 - x1) * (y2 - y1);

function Areas({ scouting, pick, onPick }: { scouting: Scouting; pick: Pick; onPick: (pick: Pick) => void }) {
  const items = pick.layer === "shots"
    ? scouting.shots.map(shot => ({ name: "Shot idea: " + shot.title, area: shot.area }))
    : scouting.features.map(feature => ({ name: "Scene detail: " + feature.label, area: feature.area }));
  return <div className={"areas " + pick.layer} role="group" aria-label="Areas on the photo">
    {items.map(({ name, area }, index) => {
      // Smaller areas sit above larger ones so each stays selectable.
      const rank = items.filter((other, i) => size(other.area) > size(area) || (size(other.area) === size(area) && i < index)).length;
      const style: CSSProperties = {
        left: area.x1 * 100 + "%", top: area.y1 * 100 + "%",
        width: (area.x2 - area.x1) * 100 + "%", height: (area.y2 - area.y1) * 100 + "%", zIndex: rank,
      };
      // Keep the number from covering an area smaller than itself.
      const tiny = area.x2 - area.x1 < 0.1 || area.y2 - area.y1 < 0.1;
      return <button key={index} style={style} className={tiny ? (area.y1 < 0.1 ? "tiny low" : "tiny") : undefined} aria-label={`${index + 1}. ${name}`} title={name}
        aria-pressed={pick.index === index} onClick={() => onPick({ layer: pick.layer, index })}>
        <span>{index + 1}</span>
      </button>;
    })}
  </div>;
}

function ShotSettings({ shot, brief }: { shot: Shot; brief: Brief }) {
  const { settings } = shot;
  if (!settings) return <p className="fine">Add a camera or lens to your brief for starting settings.</p>;
  return <div className="settings">
    <h4>Starting settings <span>for {gearText(brief)}</span></h4>
    <dl>
      {brief.lens && <div><dt>Focal length</dt><dd>{settings.focal ? focalText(settings.focal) : "No match in your range"}</dd></div>}
      <div><dt>Aperture</dt><dd>{settings.aperture}</dd></div>
      <div><dt>Shutter</dt><dd>{settings.shutter}</dd></div>
      <div><dt>ISO</dt><dd>{settings.iso}</dd></div>
    </dl>
    <p>{settings.reason}</p>
    <p className="fine">Not metered from the photo. Take a test frame and adjust to your meter and lens limits.</p>
  </div>;
}

const directions = {
  position: "Camera position",
  angle: "Shooting angle",
  placement: "Subject placement",
  framing: "Framing",
  light: "Lighting",
} as const;

function ShotNotes({ shot, scouting, brief, onPick }: {
  shot: Shot; scouting: Scouting; brief: Brief; onPick: (pick: Pick) => void;
}) {
  return <>
    <p className="kicker"><Tag claim="suggested" /> {capital(shot.style)}</p>
    <h3>{shot.title}</h3>
    <p>{shot.idea}</p>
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
    <p><Tag claim="inferred" /> Check on location: {shot.verify}</p>
    <ShotSettings shot={shot} brief={brief} />
  </>;
}

function ScoutNotes({ scouting, brief, pick, onPick, visible, onShow }: {
  scouting: Scouting; brief: Brief; pick: Pick; onPick: (pick: Pick) => void;
  visible: boolean; onShow: (visible: boolean) => void;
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
        ? <ShotNotes shot={shots[pick.index]} scouting={scouting} brief={brief} onPick={onPick} />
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

function BriefForm({ chosen, onChoose, camera, onCamera, focal, onFocal, invalid }: {
  chosen: Style[]; onChoose: (styles: Style[]) => void;
  camera: string; onCamera: (camera: string) => void;
  focal: [string, string]; onFocal: (focal: [string, string]) => void; invalid: boolean;
}) {
  const error = invalid ? { "aria-invalid": true, "aria-describedby": "lens-error" } : {};
  return <div className="brief">
    <fieldset>
      <legend>Photography style</legend>
      <div className="guide-set">{styles.map(style =>
        <button type="button" key={style} aria-pressed={chosen.includes(style)}
          onClick={() => onChoose(chosen.includes(style) ? chosen.filter(s => s !== style) : [...chosen, style])}>
          {capital(style)}
        </button>)}
      </div>
      <p className="fine">Choose any that interest you, or none for a mix.</p>
    </fieldset>
    <label className="field">Camera body <span>Optional</span>
      <input value={camera} maxLength={maxCamera} autoComplete="off" placeholder="Fujifilm X-T5" onChange={e => onCamera(e.target.value)} />
    </label>
    <fieldset>
      <legend>Lens focal range in mm <span>Optional</span></legend>
      <div className="focal">
        <input aria-label="Shortest focal length in mm" inputMode="decimal" autoComplete="off" maxLength={8} placeholder="24" value={focal[0]} {...error} onChange={e => onFocal([e.target.value, focal[1]])} />
        <span aria-hidden="true">–</span>
        <input aria-label="Longest focal length in mm" inputMode="decimal" autoComplete="off" maxLength={8} placeholder="70" value={focal[1]} {...error} onChange={e => onFocal([focal[0], e.target.value])} />
      </div>
      {invalid
        ? <p id="lens-error" className="fine" role="alert">Enter 1 to 2000 mm, shortest first.</p>
        : <p className="fine">For a prime, fill in one box.</p>}
    </fieldset>
  </div>;
}

export function Scout({ provider }: { provider: string | null }) {
  const request = useAnalysis<Scouting>(provider, "/api/scout", 90_000);
  const { result, status } = request;
  const preview = useRef<HTMLImageElement>(null);
  const [chosen, setChosen] = useState<Style[]>([]);
  const [camera, setCamera] = useState("");
  const [focal, setFocal] = useState<[string, string]>(["", ""]);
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
  const lens = parseLens(...focal);
  const brief: Brief = { styles: chosen, camera: camera.trim() || null, lens: lens === "invalid" ? null : lens };

  function send() {
    void request.send(preview.current, { "X-Frame-Brief": encodeURIComponent(JSON.stringify(brief)) });
  }

  return <div className="workspace">
    <PhotoPanel source={source} title="Location" label="Location photo and shot ideas" prompt="Drop a photo of your surroundings"
      frame={source.photo && <PhotoFrame photo={source.photo} ref={preview} id="scout-photo" alt="Your surroundings">
        {result && visible && <Areas scouting={result} pick={pick} onPick={choose} />}
      </PhotoFrame>}>
      {result && <ScoutNotes scouting={result} brief={brief} pick={pick} onPick={choose} visible={visible} onShow={show} />}
    </PhotoPanel>
    <aside className="analysis-panel">
      <div className="panel-top"><div><h2>{result ? "Scene read" : "Scouting brief"}</h2><p>{result ? "Observed, inferred and suggested" : "Your style and gear"}</p></div><span className="review-mark" aria-hidden="true">⌖</span></div>
      {!provider ? <div className="vision">
        <p>Scouting needs a vision model, and none is configured on this server. Your photo stays on this device.</p>
        <p>The <Link href="/">composition assistant</Link> works without one.</p>
      </div> : result ? <SceneSummary scouting={result} brief={brief} onAgain={reset} />
      : status === "busy" ? <section className="vision">
        <p role="status">Scouting your location…</p>
        <button className="quiet" onClick={request.reset}>Cancel scouting</button>
      </section> : <>
        <BriefForm chosen={chosen} onChoose={setChosen} camera={camera} onCamera={setCamera}
          focal={focal} onFocal={setFocal} invalid={lens === "invalid"} />
        <section className="vision">
          {source.photo ? <ConsentForm request={request} agreement="I agree to send this photo and brief for one AI scout." action="Scout this location" disabled={lens === "invalid"} onSend={send}
            failure="Scouting failed. Your brief is saved. Check consent to try again.">
            Frame sends a resized JPEG without original metadata, plus this brief, through this server to <strong>{provider}</strong>. Frame keeps no copy. Provider retention policies apply.
          </ConsentForm> : <p>Add a photo of your surroundings to scout it. Nothing is sent until you agree.</p>}
        </section>
      </>}
      <div className="note">AI can misread a scene. It only sees this photo, so confirm access, safety and light on location.</div>
    </aside>
  </div>;
}
