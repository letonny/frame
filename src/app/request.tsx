import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { maxPhotoBytes, maxSide } from "../lib/guide";

async function preparePhoto(image: HTMLImageElement) {
  await image.decode();
  const scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.fillStyle = "#808080";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  // Encode the bounded preview immediately. Chrome can defer toBlob until idle on retries.
  const [prefix, encoded] = canvas.toDataURL("image/jpeg", 0.86).split(",");
  if (prefix !== "data:image/jpeg;base64" || encoded.length > maxPhotoBytes * 4 / 3) {
    throw new Error("Invalid preview");
  }
  const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
  return new Blob([bytes], { type: "image/jpeg" });
}

/** One consented upload at a time. Every send, including a retry, needs fresh consent. */
export function useAnalysis<T>(provider: string | null, path: string, timeout = 60_000) {
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<"idle" | "busy" | "failed">("idle");
  const [result, setResult] = useState<T | null>(null);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  function reset() {
    active.current?.abort();
    active.current = null;
    setConsent(false);
    setStatus("idle");
    setResult(null);
  }

  async function send(image: HTMLImageElement | null, headers: Record<string, string> = {}) {
    if (!image || !provider || !consent || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setConsent(false);
    setStatus("busy");
    try {
      const body = await preparePhoto(image);
      controller.signal.throwIfAborted();
      const response = await fetch(path, {
        method: "POST", body, signal: AbortSignal.any([controller.signal, AbortSignal.timeout(timeout)]),
        cache: "no-store", redirect: "error",
        headers: { ...headers, "X-Frame-Consent": "yes", "X-Frame-Provider": provider },
      });
      if (!response.ok) throw new Error("Analysis unavailable");
      const data: T = await response.json();
      if (controller.signal.aborted) return;
      setResult(data);
      setStatus("idle");
    } catch {
      if (!controller.signal.aborted) setStatus("failed");
    } finally {
      if (active.current === controller) active.current = null;
    }
  }

  return { consent, setConsent, status, result, reset, send, provider };
}

type Consent = Pick<ReturnType<typeof useAnalysis>, "consent" | "setConsent" | "status">;

export function ConsentForm({ request, agreement, action, failure, disabled = false, onSend, children }: {
  request: Consent; agreement: string; action: string; failure: string;
  disabled?: boolean; onSend: () => void; children: ReactNode;
}) {
  const { consent, setConsent, status } = request;
  const description = useId();
  return <>
    <p id={description}>{children}</p>
    <label><input type="checkbox" aria-describedby={description} checked={consent} onChange={e => setConsent(e.target.checked)} /> {agreement}</label>
    <button className="primary" disabled={!consent || disabled} onClick={onSend}>{action}</button>
    {status === "failed" && <p role="alert">{failure}</p>}
  </>;
}
