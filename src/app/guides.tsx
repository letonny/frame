import { Icon } from "./ui";

const icons = ["grid", "center", "diagonals", "golden", "none"] as const;
export const guides = ["Thirds", "Center", "Diagonals", "Golden ratio", "None"] as const;
export type Guide = typeof guides[number];

export function Grid({ guide }: { guide: Guide }) {
  if (guide === "None") return null;
  if (guide === "Diagonals") return <svg viewBox="0 0 100 100" preserveAspectRatio="none">
    <path d="M0 0 L100 100 M100 0 L0 100" vectorEffect="non-scaling-stroke"/>
  </svg>;
  if (guide === "Center") return <div className="center"><i/><i/></div>;
  const split = guide === "Thirds" ? 1 / 3 : (3 - Math.sqrt(5)) / 2;
  const near = split * 100 + "%", far = (1 - split) * 100 + "%";
  return <div className="thirds">
    <i style={{ left: near }}/><i style={{ left: far }}/>
    <i style={{ top: near }}/><i style={{ top: far }}/>
  </div>;
}

export function GuidePicker({ guide, onChange }: { guide: Guide; onChange: (guide: Guide) => void }) {
  return <div className="guide-set grids" role="group" aria-label="Composition guide">
    {guides.map((g, i) => <button key={g} title={g} aria-label={g} aria-pressed={guide === g} onClick={() => onChange(g)}><Icon name={icons[i]}/><span>{g}</span></button>)}
  </div>;
}
