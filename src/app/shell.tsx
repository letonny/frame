"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Portrait, type PortraitActions } from "./portrait";
import { Scout } from "./scout";
import { Icon } from "./ui";
import Workspace from "./workspace";

const tabs = [["/", "Composition", "grid"], ["/scout", "Scout", "compass"], ["/portrait", "Portrait", "person"]] as const;

/** Keep every workspace mounted across navigation, including any unsaved edits. */
export function Shell({ provider, children }: { provider: string | null; children: React.ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const portrait = useRef<PortraitActions>(null);
  const help = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => dialog.close());
  }, [path]);

  return <>
    <a className="skip" href="#work">Skip to workspace</a>
    <header className="header">
      <Link href="/" className="brand"><Icon name="frame" size={30}/>Frame</Link>
      <nav className="tabs" aria-label="Workspaces">
        {tabs.map(([href, name, icon]) =>
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>
            <Icon name={icon}/>{name}
          </Link>)}
      </nav>
      <div className="header-end">
        <span className="privacy"><Icon name="lock" size={15}/>{provider ? "Local by default" : "On device"}</span>
        <button aria-label="Help and privacy" title="Help and privacy" onClick={() => help.current?.showModal()}><Icon name="help" size={20}/></button>
      </div>
    </header>
    <main id="work" tabIndex={-1}>
      {children}
      <div hidden={path === "/scout" || path === "/portrait"}><Workspace provider={provider} /></div>
      <div hidden={path !== "/scout"}><Scout provider={provider} onPortrait={handoff => {
        portrait.current?.receive(handoff);
        router.push("/portrait");
      }} /></div>
      <div hidden={path !== "/portrait"}><Portrait ref={portrait} provider={provider} /></div>
    </main>
    <dialog className="help" aria-labelledby="help-title" ref={help}>
      <button className="quiet" aria-label="Close help" onClick={() => help.current?.close()}><Icon name="close"/></button>
      <h2 id="help-title">Using Frame</h2>
      <h3>Composition</h3>
      <p>Choose a photo or try the sample. Compare guides and open Studio to crop, straighten and export a copy. Use Tab to select a crop handle, then the arrow keys to move it. Hold Shift for larger steps.</p>
      <h3>Scout</h3>
      <p>Choose a location photo and optional gear for shot ideas. Portrait shots can be carried into Portrait.</p>
      <h3>Portrait</h3>
      <p>Plan poses for a place, or review a portrait you have made. Pose drawings are generic illustrations. Frame does not detect or track body landmarks.</p>
      <p>Switching workspaces keeps every photo open. Press Escape to close a dialog.</p>
      <h3>Photo privacy</h3>
      <p>Photos and edits stay in memory until you remove or replace the photo, reload or close this page. Export saves a separate file.</p>
      <p>{provider ? <>Only a review you approve sends a resized JPEG without original metadata through Frame to <strong>{provider}</strong>. Provider retention policies apply.</> : "AI review, scouting and portrait direction are unavailable on this server. Local analysis and editing work on this device."}</p>
      <small>Sample images are AI-generated.</small>
    </dialog>
  </>;
}
