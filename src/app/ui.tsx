import { useId, useState, type ReactNode } from "react";

const paths = {
  frame: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6 M8 8h8v8H8Z",
  grid: "M3 4h18v16H3z M9 4v16m6-16v16M3 9.33h18M3 14.67h18",
  compass: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z",
  person: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21c0-5 3.5-7 8-7s8 2 8 7",
  lock: "M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 4v3",
  help: "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM9 9a3 3 0 1 1 4 2.83q-1 .35-1 2.17m0 3h.01",
  upload: "M12 16V3m-5 5 5-5 5 5M4 14v6h16v-6",
  camera: "M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z",
  arrow: "M3 12h17m-6-6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  close: "M5 5l14 14M5 19 19 5",
  replace: "M3 9h17l-4-4m5 10H4l4 4",
  crop: "M6 2v16h16M2 6h16v16M9 15 21 3",
  undo: "M4 10h11a5 5 0 1 1 0 10h-4M9 5l-5 5 5 5",
  reset: "M4 10a8.5 8.5 0 1 1 1 7M4 4v6h6",
  export: "M12 3v13m-5-5 5 5 5-5M4 15v6h16v-6",
  center: "M3 4h18v16H3zM3 12h18M12 4v16",
  diagonals: "M3 4h18v16H3zM3 4l18 16M3 20 21 4",
  golden: "M3 4h18v16H3zM14 4v16M14 14h7M17 14v6M14 17h3",
  none: "M3 4h18v16H3z",
  sliders: "M3 7h7m4 0h7M3 17h11m4 0h3M10 4v6h4V4zM14 14v6h4v-6z",
};

export function Icon({ name, size = 18 }: { name: keyof typeof paths; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}

export function Inspector({ title, children }: {
  title: string; children: ReactNode;
}) {
  const id = useId();
  const [expanded, setExpanded] = useState(true);
  return <aside className="analysis-panel" aria-label={title}>
    <h2>
      <button aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
        <Icon name="sliders" />{title}<Icon name="down" />
      </button>
    </h2>
    <div id={id} hidden={!expanded}>{children}</div>
  </aside>;
}
