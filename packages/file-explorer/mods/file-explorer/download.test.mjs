import assert from "node:assert/strict";
// download.js imports "herdr"; test its pure part by loading the function text alone.
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("./download.js", import.meta.url), "utf8");
const body = src.slice(src.indexOf("export function sshTarget"), src.indexOf("const base"));
const sshTarget = new Function(`${body.replace("export ", "")}; return sshTarget;`)();

const ms = [{ name: "data", target: "data", via: false }, { name: "data-ariq", target: "data", via: false }, { name: "fly", target: null, via: true }];
assert.deepEqual(sshTarget(ms, "data-ariq"), { target: "data" });
assert.match(sshTarget(ms, "fly").error, /isn't reached over ssh/);
assert.match(sshTarget(ms, "nope").error, /No machine/);
console.log("ok");
