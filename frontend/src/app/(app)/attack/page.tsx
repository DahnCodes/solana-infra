import type { Metadata } from "next";
import { AttackPanel } from "./attack-panel";

export const metadata: Metadata = { title: "Attack simulation · Breakglass" };

export default function AttackPage() {
  return <AttackPanel />;
}
