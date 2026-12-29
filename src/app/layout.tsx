import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Frame — Composition assistant",
  description: "Explore photo composition, visual balance, and framing privately in your browser.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
