// Copies the Breakglass IDL from the backend branch into the frontend, so
// the app builds without the backend's folders. Run after the backend's IDL
// changes: `pnpm sync-idl` (fetches origin/backend first).
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const REF = process.env.IDL_REF ?? "origin/backend";
const git = (...args) => execFileSync("git", args, { encoding: "utf8" });

git("fetch", "-q", "origin", "backend");
const commit = git("rev-parse", "--short", REF).trim();
for (const [from, to] of [
  ["clients/ts/idl/breakglass.json", "src/lib/breakglass/idl/breakglass.json"],
  ["clients/ts/idl/breakglass.ts", "src/lib/breakglass/idl/breakglass.ts"],
]) {
  writeFileSync(to, git("show", `${REF}:${from}`));
  console.log(`${to} <- ${REF} (${commit}):${from}`);
}
