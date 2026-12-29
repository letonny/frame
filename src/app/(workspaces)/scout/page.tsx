import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frame — Location scout",
  description: "Photograph your surroundings and explore shot ideas grounded in what is visible.",
};

export default function ScoutPage() {
  return <section className="intro">
    <h1>Location scout</h1>
    <p>Photograph your surroundings and find the shots already there, with ideas for position, framing and light.</p>
  </section>;
}
