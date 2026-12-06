import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const url = "https://raw.githubusercontent.com/Jahia/jahia-dev/v1.0.0/oxlintrc.json";
const dir = join(tmpdir(), "jahia-dev");
const cache = join(dir, `${createHash("sha256").update(url).digest("hex")}.json`);

async function load() {
  try {
    return JSON.parse(await readFile(cache, "utf8"));
  } catch {}
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const text = await response.text();
  await mkdir(dir, { recursive: true });
  await writeFile(cache, text);
  return JSON.parse(text);
}

export default {
  extends: [await load()],
  ignorePatterns: [
    "node",
    "node_modules",
    "target",
    "tests",
    ".__mf__temp",
    "src/main/resources/javascript/apps",
    "src/main/resources/javascript/locales",
  ],
  // The rules that fail on the code that predates oxlint are off until a change fixes that code.
  rules: {
    "no-shadow": "error",
    "jsx-a11y/aria-role": "off",
    "jsx-a11y/no-noninteractive-element-interactions": "off",
    "jsx-a11y/prefer-tag-over-role": "off",
    "react/refs": "off",
    "react/set-state-in-effect": "off",
    "unicorn/prefer-string-starts-ends-with": "off",
  },
};
