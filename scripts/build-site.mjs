import { mkdir, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { dirname, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const webRoot = join(projectRoot, "web");
const distRoot = join(projectRoot, "dist");
const templatePath = join(projectRoot, "worker", "index.template.js");

async function collectFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectFiles(path));
    else files.push(path);
  }
  return files;
}

const files = await collectFiles(webRoot);
const assets = {};
for (const file of files) {
  if (extname(file) === ".map") continue;
  const route = `/${relative(webRoot, file).split(sep).join("/")}`;
  assets[route] = await readFile(file, "utf8");
}

const template = await readFile(templatePath, "utf8");
const output = template.replace("__ASSET_MANIFEST__", JSON.stringify(assets));
if (output === template) throw new Error("Asset manifest placeholder tidak ditemukan.");

await rm(distRoot, { recursive: true, force: true });
await mkdir(join(distRoot, "server"), { recursive: true });
await mkdir(join(distRoot, ".openai"), { recursive: true });
await writeFile(join(distRoot, "server", "index.js"), output);
await writeFile(join(distRoot, ".openai", "hosting.json"), await readFile(join(projectRoot, ".openai", "hosting.json")));
console.log(`Built ${Object.keys(assets).length} assets into dist/server/index.js`);
