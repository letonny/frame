import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Frame — Location scout",
  description: "Photograph your surroundings and explore shot ideas grounded in what is visible.",
};

export default function ScoutPage() {
  return <h1 className="visually-hidden">Location scout</h1>;
}
