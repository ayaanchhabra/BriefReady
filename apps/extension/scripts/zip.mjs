// Packs dist into one ZIP that the website offers as a download. Works on Windows, Mac and Vercel.
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const dist = fileURLToPath(new URL("../dist", import.meta.url));
const target = fileURLToPath(new URL("../../web/public", import.meta.url));
const files = {};
for (const name of readdirSync(dist, { recursive: true })) {
  const path = join(dist, name);
  if (statSync(path).isFile()) files["briefready-extension/" + relative(dist, path).split(sep).join("/")] = readFileSync(path);
}
if (!files["briefready-extension/manifest.json"]) throw new Error("Build the extension first.");
mkdirSync(target, { recursive: true });
writeFileSync(join(target, "briefready-extension.zip"), zipSync(files));
console.log("Packed " + Object.keys(files).length + " files into apps/web/public/briefready-extension.zip");
