import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd());
const kind = (process.argv[2] || "patch").toLowerCase();
if (!["major", "minor", "patch"].includes(kind)) {
  console.error("usage: node scripts/bump-version.mjs [major|minor|patch]");
  process.exit(1);
}

const pkgPath = path.join(root, "package.json");
const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
const parts = String(pkg.version).split(".").map(Number);
if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
  console.error(`invalid package version: ${pkg.version}`);
  process.exit(1);
}
if (kind === "major") {
  parts[0] += 1;
  parts[1] = 0;
  parts[2] = 0;
} else if (kind === "minor") {
  parts[1] += 1;
  parts[2] = 0;
} else {
  parts[2] += 1;
}
const version = parts.join(".");

const replaceOnce = (file, pattern, replacement) => {
  const full = path.join(root, file);
  const source = fs.readFileSync(full, "utf8");
  if (!pattern.test(source)) throw new Error(`version pattern not found in ${file}`);
  fs.writeFileSync(full, source.replace(pattern, replacement));
};

pkg.version = version;
fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + "\n");
replaceOnce("src-tauri/Cargo.toml", /^version = "[^"]+"/m, `version = "${version}"`);
replaceOnce("src-tauri/tauri.conf.json", /"version": "[^"]+"/, `"version": "${version}"`);
replaceOnce("src-tauri/Cargo.lock", /(name = "charon"\nversion = ")[^"]+(")/, `$1${version}$2`);
fs.writeFileSync(
  path.join(root, "src/version.ts"),
  `// Updated by scripts/bump-version.mjs. Keep in sync with package.json / Cargo.toml / tauri.conf.json.\nexport const APP_VERSION = "${version}";\n`
);

console.log(version);
