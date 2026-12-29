import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import NextImage from "next/image";
import { Icon } from "./ui";
import { Grid } from "./guides";

export type Photo = { file: File; url: string; name: string; image: HTMLImageElement; width: number; height: number };
const accepted = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Holds one local photo. `accept` runs once a new photo has decoded, just before it replaces the old one,
 * and may throw to reject it. `clear` runs when the photo is removed.
 */
export function usePhoto(accept: (image: HTMLImageElement) => void, clear: () => void) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef(0);
  const activeURL = useRef<string | null>(null);
  useEffect(() => () => {
    request.current++;
    if (activeURL.current) URL.revokeObjectURL(activeURL.current);
  }, []);

  /** Resolves to true once this photo is the one on screen. */
  async function load(file?: File | "coast" | "courtyard"): Promise<boolean> {
    if (!file) return false;
    const id = ++request.current;
    setError("");
    setLoading(true);
    if (typeof file === "string") {
      try {
        const response = await fetch("/" + file + ".jpg");
        if (!response.ok) throw new Error();
        file = new File([await response.blob()], file + ".jpg", { type: "image/jpeg" });
        if (id !== request.current) return false;
      } catch {
        if (id === request.current) {
          setError("Couldn’t open the sample. Try again or choose a photo.");
          setLoading(false);
        }
        return false;
      }
    }
    if (!accepted.has(file.type) || file.size > 20 * 1024 * 1024 || file.size === 0) {
      setLoading(false);
      setError("Choose a JPEG, PNG or WebP up to 20 MB."); return false;
    }
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (id !== request.current) { URL.revokeObjectURL(url); return false; }
      if (image.naturalWidth < 3 || image.naturalHeight < 3 || image.naturalWidth * image.naturalHeight > 60_000_000) {
        throw new Error("unsupported dimensions");
      }
      accept(image);
      if (activeURL.current) URL.revokeObjectURL(activeURL.current);
      activeURL.current = url;
      setPhoto({ file, url, image, name: file.name, width: image.naturalWidth, height: image.naturalHeight });
      return true;
    } catch {
      URL.revokeObjectURL(url);
      if (id === request.current) setError("Couldn’t open this image. Try a valid photo between 3 × 3 pixels and 60 megapixels.");
      return false;
    } finally {
      if (id === request.current) setLoading(false);
    }
  }

  function remove() {
    clear();
    request.current++;
    if (activeURL.current) URL.revokeObjectURL(activeURL.current);
    activeURL.current = null;
    setPhoto(null); setError(""); setLoading(false);
  }

  return { photo, error, loading, load, remove };
}

const intros = {
  composition: {
    name: "Composition", heading: <>Find your <em>frame.</em></>, sample: "coast",
    text: "Study the balance of a photograph, refine the crop and compare it with the original.",
  },
  scout: {
    name: "Location scout", heading: <>Scout the <em>scene.</em></>, sample: "courtyard",
    text: "Explore camera angles, light and framing from a photo of your surroundings.",
  },
  plan: {
    name: "Plan a portrait", heading: <>Direct the <em>pose.</em></>, sample: "courtyard",
    text: "Start with a photo of the place. Get poses, placement and light that suit it.",
  },
  review: {
    name: "Review a portrait", heading: <>Refine the <em>portrait.</em></>, sample: "coast",
    text: "Start with a portrait you have made. Get specific changes to the pose and framing.",
  },
} as const;
const samples = {
  coast: { alt: "Surfer walking along the shore below coastal cliffs", caption: "Coastal study" },
  courtyard: { alt: "Sunlight across a stone colonnade", caption: "Light study" },
};

type PanelProps = {
  source: ReturnType<typeof usePhoto>;
  label: string;
  intro?: keyof typeof intros;
  onboarding?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
  frame: ReactNode;
};

export function PhotoPanel({ source, label, intro = "composition", onboarding, actions, frame, children }: PanelProps) {
  const { photo, loading, error, load, remove } = source;
  const [dragging, setDragging] = useState(false);
  const [grid, showGrid] = useState(intro === "composition");
  const input = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const fileInfo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (photo && document.activeElement === document.body) fileInfo.current?.focus();
  }, [photo]);
  const { name, heading, text, sample } = intros[intro];
  const choose = () => input.current?.click();
  const fileProps = {
    type: "file", accept: "image/jpeg,image/png,image/webp", hidden: true,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      void load(file);
    },
  };
  const message = <>
    {loading && <p role="status">Opening photo…</p>}
    {error && <p role="alert">{error}</p>}
  </>;
  return <section className={"image-panel" + (dragging ? " dragging" : "")} aria-label={label}
    onDragOver={e => { e.preventDefault(); setDragging(true); }}
    onDragLeave={e => { if (!(e.relatedTarget instanceof Node && e.currentTarget.contains(e.relatedTarget))) setDragging(false); }}
    onDrop={e => { e.preventDefault(); setDragging(false); void load(e.dataTransfer.files[0]); }}>
    <input {...fileProps} ref={input} aria-label="Upload photo" />
    <input {...fileProps} ref={camera} capture="environment" aria-label="Camera" />
    {photo ? <>
      <div className="photo-bar">
        <div className="file-info" ref={fileInfo} tabIndex={-1}><span title={photo.name}>{photo.name}</span><small>{photo.width} × {photo.height} px</small></div>
        <button className="quiet" aria-label="Replace photo" title="Replace photo" onClick={choose}><Icon name="replace"/><span>Replace</span></button>
        <button className="quiet" aria-label="Remove" title="Remove photo" onClick={remove}><Icon name="close"/></button>
        {actions}
      </div>
      {message}
      <div className="canvas-bed">{frame}</div>
      {children}
    </> : <div className="welcome">
      <div className="welcome-copy">
        <div className="eyebrow">{name}</div>
        <h2>{heading}</h2>
        <p>{text}</p>
        <div className="import-actions">
          <button className="primary" disabled={loading} onClick={choose}><Icon name="upload"/>Choose photo</button>
          <button className="capture" disabled={loading} onClick={() => camera.current?.click()}><Icon name="camera"/>Take photo</button>
          <span>or drop one here</span>
        </div>
        <small>JPEG, PNG or WebP · Up to 20 MB</small>
        {message}
        {onboarding}
      </div>
      <figure>
        <div className="sample">
          <NextImage src={"/" + sample + ".jpg"} unoptimized width={1536} height={1024}
            alt={samples[sample].alt}/>
          {grid && <div className="overlay" aria-hidden="true"><Grid guide="Thirds"/></div>}
        </div>
        <figcaption>
          <button aria-label="Sample thirds guide" aria-pressed={grid} title="Toggle thirds guide" onClick={() => showGrid(!grid)}><Icon name="grid"/></button>
          <span>{samples[sample].caption}</span>
          <button disabled={loading} onClick={() => void load(sample)}>Try sample<Icon name="arrow" size={16}/></button>
        </figcaption>
      </figure>
    </div>}
  </section>;
}

export function PhotoFrame({ photo, ref, id, alt, children }: {
  photo: Photo; ref: Ref<HTMLImageElement>; id: string; alt: string; children: ReactNode;
}) {
  return <div id={id} className="preview" style={{ width: `min(100%, ${photo.width}px, calc(var(--canvas-height) * ${photo.width / photo.height}))` }}>
    {/* The blob URL is generated locally, has no remote source, and is revoked when replaced. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img ref={ref} src={photo.url} alt={alt} />
    {children}
  </div>;
}
