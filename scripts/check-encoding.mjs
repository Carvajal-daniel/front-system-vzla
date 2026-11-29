import { readdirSync, readFileSync } from "node:fs";
import { join, extname } from "node:path";

const ROOTS = ["app", "components", "lib", "src"];
const EXT = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".json"]);
const SKIP = new Set(["node_modules", ".next", ".git"]);
// Common UTF-8-as-Windows-1252 mojibake sequences, including repeated corruption.
const BAD =
  /\u00C3[\u00A0-\u00BF\u0192\u0152\u02C6\u2018-\u201E\u2020-\u2022\u2030\u2039\u203A]|\u00C2[\u0080-\u00BF\u2018-\u201E\u2020-\u2022]|\u00E2\u20AC|\uFFFD/;

let found = 0;
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(path);
      continue;
    }
    if (!EXT.has(extname(path))) continue;
    readFileSync(path, "utf8").split(/\r?\n/).forEach((line, index) => {
      if (BAD.test(line)) {
        found++;
        console.log(`${path}:${index + 1}: ${line.trim().slice(0, 120)}`);
      }
    });
  }
}

for (const root of ROOTS) {
  try {
    walk(root);
  } catch {
    // Optional source roots may not exist in every project layout.
  }
}

if (found) {
  console.error(`\n${found} line(s) with corrupted encoding.`);
  process.exit(1);
}
console.log("Encoding OK.");
