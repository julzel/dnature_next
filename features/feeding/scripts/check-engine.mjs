import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { engineVersion } from "@dnature/feeding-engine";
import manifest from "../../../package.json" with { type: "json" };
import lock from "../../../package-lock.json" with { type: "json" };

const name = "@dnature/feeding-engine";
const { version, resolved } = lock.packages[`node_modules/${name}`];
const tarball = `file:vendor/dnature-feeding-engine-${version}.tgz`;
assert.equal(manifest.dependencies[name], tarball, "Pin the storefront to the versioned engine tarball.");
assert.equal(resolved, tarball, "Refresh the engine lockfile with npm install.");
assert.equal(engineVersion, `internal-package-builder-v${version}`, "Installed engine differs from the lockfile. Run npm ci.");

// Compile the sales source in memory, so an unversioned rule change or stale sales dist cannot hide drift.
function checkSalesBuild(ts, root) {
  const config = ts.getParsedCommandLineOfConfigFile(resolve(root, "tsconfig.json"), {}, ts.sys);
  assert.ok(config && !config.errors.length, "Cannot read the sales engine TypeScript configuration.");
  const installed = fileURLToPath(new URL(".", import.meta.resolve(name)));
  const remaining = new Set(readdirSync(installed, { recursive: true }).filter(path => /\.(js|json)$/.test(path)));
  const program = ts.createProgram(config.fileNames, config.options);
  const result = program.emit(undefined, (file, data) => {
    if (!/\.(js|json)$/.test(file)) return;
    const path = relative(config.options.outDir, file);
    assert.ok(remaining.delete(path) && readFileSync(resolve(installed, path), "utf8") === data,
      `Engine mismatch in ${path}. Bump, pack and install the sales engine release.`);
  });
  assert.ok(!result.emitSkipped && !remaining.size, "Storefront engine files differ from the sales build.");
}

const sales = new URL("../../../../dnature_website/", import.meta.url);
const source = new URL("src/features/quotations/engine/package.json", sales);
const compiler = new URL("node_modules/typescript/lib/typescript.js", sales);
const checks = ["storefront lockfile"];
if (existsSync(source)) {
  const release = JSON.parse(readFileSync(source, "utf8"));
  assert.equal(version, release.version, `Sales uses ${release.version}. Pack and install that release before building.`);
  checks.push("sales version");
  if (existsSync(compiler)) {
    const { default: ts } = await import(compiler.href);
    checkSalesBuild(ts, fileURLToPath(new URL(".", source)));
    checks.push("compiled sales rules and catalog");
  }
}
console.log(`Verified ${engineVersion} against ${checks.join(", ")}.`);
