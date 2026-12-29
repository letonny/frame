"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { Scout } from "./scout";
import { Icon } from "./ui";
import Workspace from "./workspace";

const tabs = [["/", "Composition", "grid"], ["/scout", "Scout", "compass"]] as const;

/** Keep both workspaces mounted across navigation, including any unsaved edits. */
export function Shell({ provider, children }: { provider: string | null; children: React.ReactNode }) {
  const path = usePathname();
  const scouting = path === "/scout";
  const help = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => dialog.close());
  }, [scouting]);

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
      <div hidden={scouting}><Workspace provider={provider} /></div>
      <div hidden={!scouting}><Scout provider={provider} /></div>
    </main>
    <dialog className="help" aria-labelledby="help-title" ref={help}>
      <button className="quiet" aria-label="Close help" onClick={() => help.current?.close()}><Icon name="close"/></button>
      <h2 id="help-title">Using Frame</h2>
      <h3>Composition</h3>
      <p>Choose a photo or try the sample. Compare guides and open Studio to crop, straighten and export a copy. Use Tab to select a crop handle, then the arrow keys to move it. Hold Shift for larger steps.</p>
      <h3>Scout</h3>
      <p>Choose a location photo and optional gear for shot ideas. Switch workspaces to keep both photos open. Press Escape to close a dialog.</p>
      <h3>Photo privacy</h3>
      <p>Photos and edits stay in memory until you remove or replace the photo, reload or close this page. Export saves a separate file.</p>
      <p>{provider ? <>Only a review you approve sends a resized JPEG without original metadata through Frame to <strong>{provider}</strong>. Provider retention policies apply.</> : "AI review and location scouting are unavailable on this server. Local analysis and editing work on this device."}</p>
      <small>Sample images are AI-generated.</small>
    </dialog>
  </>;
}
