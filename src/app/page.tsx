import { connection } from "next/server";
import { visionConfig } from "../server/vision";
import Workspace from "./workspace";

export default async function Home() {
  await connection();
  return <Workspace provider={visionConfig()?.endpoint.host ?? null} />;
}
