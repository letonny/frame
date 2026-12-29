import { useId, useState, type CSSProperties, type ReactNode } from "react";
import { focalText, gearText, maxCamera, parseLens, type Gear } from "../lib/brief";
import type { Area, Settings } from "../lib/scout";

type Claim = "observed" | "inferred" | "suggested";
export const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

export function Tag({ claim }: { claim: Claim }) {
  return <span className={"tag " + claim}>{capital(claim)}</span>;
}

const size = ({ x1, y1, x2, y2 }: Area) => (x2 - x1) * (y2 - y1);

/** Numbered, selectable boxes. Solid outlines mark observed details and dashed ones mark suggestions. */
export function Areas({ items, layer, selected, onSelect, children }: {
  items: { name: string; area: Area }[]; layer: "shots" | "features";
  selected: number; onSelect: (index: number) => void;
  /** Drawn inside the selected area. */
  children?: ReactNode;
}) {
  return <div className={"areas " + layer} role="group" aria-label="Areas on the photo">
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
        aria-pressed={selected === index} onClick={() => onSelect(index)}>
        <span>{index + 1}</span>
        {selected === index && children}
      </button>;
    })}
  </div>;
}

export function ShotSettings({ settings, gear }: { settings?: Settings; gear: Gear }) {
  if (!settings) return <p className="fine">Add a camera or lens to your brief for starting settings.</p>;
  return <div className="settings">
    <h4>Starting settings <span>for {gearText(gear)}</span></h4>
    <dl>
      {gear.lens && <div><dt>Focal length</dt><dd>{settings.focal ? focalText(settings.focal) : "No match in your range"}</dd></div>}
      <div><dt>Aperture</dt><dd>{settings.aperture}</dd></div>
      <div><dt>Shutter</dt><dd>{settings.shutter}</dd></div>
      <div><dt>ISO</dt><dd>{settings.iso}</dd></div>
    </dl>
    <p>{settings.reason}</p>
    <p className="fine">Not metered from the photo. Take a test frame and adjust to your meter and lens limits.</p>
  </div>;
}

/** The gear fields and what they currently mean. Lens is null while the entry is invalid. */
export function useGear() {
  const [camera, setCamera] = useState("");
  const [focal, setFocal] = useState<[string, string]>(["", ""]);
  const parsed = parseLens(...focal);
  const invalid = parsed === "invalid";
  const gear: Gear = { camera: camera.trim() || null, lens: invalid ? null : parsed };
  return { camera, setCamera, focal, setFocal, invalid, gear };
}

export function BriefForm<S extends string>({ legend, styles, chosen, onChoose, fields }: {
  legend: string; styles: readonly S[]; chosen: S[]; onChoose: (styles: S[]) => void;
  fields: ReturnType<typeof useGear>;
}) {
  const { camera, setCamera: onCamera, focal, setFocal: onFocal, invalid } = fields;
  const errorId = useId();
  const error = invalid ? { "aria-invalid": true, "aria-describedby": errorId } : {};
  return <div className="brief">
    <fieldset>
      <legend>{legend}</legend>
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
        ? <p id={errorId} className="fine" role="alert">Enter 1 to 2000 mm, shortest first.</p>
        : <p className="fine">For a prime, fill in one box.</p>}
    </fieldset>
  </div>;
}
