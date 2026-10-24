import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const workerPath = join(projectRoot, "dist", "server", "index.js");
const manifestPath = join(projectRoot, "dist", ".openai", "hosting.json");
const [source, manifestSource] = await Promise.all([readFile(workerPath, "utf8"), readFile(manifestPath, "utf8")]);
const manifest = JSON.parse(manifestSource);

assert.equal(manifest.project_id, "appgprj_6adc675cd89c8191b660e971d6dbb4d4");
assert.equal("static" in manifest, false);
assert.equal(source.includes("script.google.com/macros/s/"), false, "Endpoint Google tidak boleh masuk artefak");
assert.equal(source.includes("sourceMappingURL"), false, "Source map tidak boleh dipublikasikan");

const worker = (await import(`${pathToFileURL(workerPath)}?v=${Date.now()}`)).default;
assert.equal(typeof worker.fetch, "function");

const page = await worker.fetch(new Request("https://example.test/"), {});
assert.equal(page.status, 200);
assert.match(page.headers.get("content-security-policy"), /frame-ancestors 'none'/);
assert.equal(page.headers.get("strict-transport-security"), "max-age=31536000");
assert.equal(page.headers.get("x-frame-options"), "DENY");

const invalid = await worker.fetch(new Request("https://example.test/api/member?method=name&name=a"), {});
assert.equal(invalid.status, 400);
assert.equal(invalid.headers.get("cache-control"), "no-store");

console.log("Artifact Worker valid; endpoint tidak bocor dan security headers aktif");
