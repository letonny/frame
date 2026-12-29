import type { Metadata } from "next";
import "./globals.css";
import "./vision.css";

export const metadata: Metadata = {
  title: "Frame — Composition assistant",
  description: "Explore photo composition with on-device guides and optional AI feedback.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
