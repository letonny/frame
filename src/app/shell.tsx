"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { Scout } from "./scout";
import Workspace from "./workspace";

const tabs = [["/", "Composition"], ["/scout", "Scout"]] as const;

/** Both workspaces stay mounted, so switching between them keeps photos, results and unsaved edits. */
export function Shell({ provider, children }: { provider: string | null; children: React.ReactNode }) {
  const path = usePathname();
  const scouting = path === "/scout";
  useEffect(() => {
    // Browser navigation can hide an open studio. Close it so the page does not stay inert.
    document.querySelectorAll<HTMLDialogElement>("dialog[open]").forEach(dialog => dialog.close());
  }, [scouting]);

  return <main className="shell">
    <header className="header">
      <div className="brand"><span className="brand-mark" aria-hidden="true">⌗</span> frame<span className="brand-period">.</span></div>
      <nav className="tabs" aria-label="Workspaces">
        {tabs.map(([href, name]) =>
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined}>{name}</Link>)}
      </nav>
      <span className="privacy"><span className="dot"/> {provider ? "Local by default · AI optional" : "On-device analysis"}</span>
    </header>
    {children}
    <div hidden={scouting}><Workspace provider={provider} /></div>
    <div hidden={!scouting}><Scout provider={provider} /></div>
    <footer>Frame <span>·</span> {scouting ? "Location study" : "Composition study"}</footer>
  </main>;
}
