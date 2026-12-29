import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";

export type Photo = { url: string; name: string; image: HTMLImageElement; width: number; height: number };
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

  async function load(file?: File) {
    if (!file) return;
    const id = ++request.current;
    setError("");
    setLoading(false);
    if (!accepted.has(file.type) || file.size > 20 * 1024 * 1024 || file.size === 0) {
      setError("Choose a JPEG, PNG, or WebP image under 20 MB."); return;
    }
    setLoading(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (id !== request.current) { URL.revokeObjectURL(url); return; }
      if (image.naturalWidth < 3 || image.naturalHeight < 3 || image.naturalWidth * image.naturalHeight > 60_000_000) {
        throw new Error("unsupported dimensions");
      }
      accept(image);
      if (activeURL.current) URL.revokeObjectURL(activeURL.current);
      activeURL.current = url;
      setPhoto({ url, image, name: file.name, width: image.naturalWidth, height: image.naturalHeight });
    } catch {
      URL.revokeObjectURL(url);
      if (id === request.current) setError("This photo could not be analyzed. Try a smaller, supported image.");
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

type PanelProps = {
  source: ReturnType<typeof usePhoto>;
  title: string;
  label: string;
  prompt: string;
  /** Extra controls beside Replace photo. */
  actions?: ReactNode;
  /** Shown below the photo once there is one. */
  children?: ReactNode;
  /** The photo itself, usually a PhotoFrame. */
  frame: ReactNode;
};

export function PhotoPanel({ source, title, label, prompt, actions, frame, children }: PanelProps) {
  const { photo, loading, error, load, remove } = source;
  const [dragging, setDragging] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const choose = () => input.current?.click();
  return <section className="image-panel" aria-label={label}>
    <div className="panel-top">
      <div><h2>{title}</h2><p>{photo ? photo.width + " × " + photo.height + " px" : "Upload a photo to get started"}</p></div>
      {photo && <div className="photo-actions">
        <button className="quiet" onClick={choose}>Replace photo</button>
        {actions}
      </div>}
    </div>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="visually-hidden" onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; void load(f); }} aria-label="Upload photo" />
    {photo ? <>
      {frame}
      {children}
      <div className="file-row"><span title={photo.name}>{photo.name}</span><button className="quiet" onClick={remove}>Remove</button></div>
    </> : <button className={"upload " + (dragging ? "dragging" : "")} onClick={choose} onDragOver={e => {e.preventDefault(); setDragging(true);}} onDragLeave={() => setDragging(false)} onDrop={e => {e.preventDefault();setDragging(false);void load(e.dataTransfer.files[0]);}} disabled={loading}>
      <span className="upload-icon" aria-hidden="true">↑</span>
      <strong>{loading ? "Analyzing photo…" : prompt}</strong>
      <span>or choose a file</span>
      <small>JPEG, PNG or WebP · Up to 20 MB</small>
    </button>}
    {loading && photo && <p role="status" className="status">Analyzing new photo…</p>}
    {error && <p role="alert" className="error">{error}</p>}
  </section>;
}

export function PhotoFrame({ photo, ref, id, alt, children }: {
  photo: Photo; ref: Ref<HTMLImageElement>; id: string; alt: string; children: ReactNode;
}) {
  return <div id={id} className="preview" style={{ width: `min(${photo.width}px, ${65 * photo.width / photo.height}vh)` }}>
    {/* The blob URL is generated locally, has no remote source, and is revoked when replaced. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img ref={ref} src={photo.url} alt={alt} />
    {children}
  </div>;
}
