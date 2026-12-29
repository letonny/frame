import { connection } from "next/server";
import { visionConfig } from "../../server/vision";
import { Shell } from "../shell";

export default async function WorkspacesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  await connection();
  return <Shell provider={visionConfig()?.endpoint.host ?? null}>{children}</Shell>;
}
