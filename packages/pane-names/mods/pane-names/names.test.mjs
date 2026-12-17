import assert from "node:assert/strict";
import { slug, address, attached } from "./names.js";

assert.equal(slug("Perf Review"), "perf-review");
assert.equal(slug("  --Fix: login!! "), "fix-login");
assert.equal(slug("a".repeat(40)).length, 32);
assert.equal(slug("!!!"), "");

assert.equal(address({ pane: "pn1", terminal: "t7" }), "t7");
assert.equal(address({ pane: "data/pn1", terminal: "t7" }), "data/t7");
assert.equal(address({ pane: "data/pn1", terminal: "data/t7" }), "data/t7");

const live = [
  { address: "data/t2m", agent: "bash" },
  { address: "data/t2p", agent: "claude-code", name: "api-1" },
  { address: "t2p", agent: "claude-code", name: "api-1" },
];
assert.equal(attached(["hc", "attach", "api-1"], "data", live), live[1]); // by name, remote
assert.equal(attached(["/home/me/.local/bin/hc", "attach", "--history", "50", "t2p"], "data", live), live[1]);
assert.equal(attached(["hc", "attach", "t2p", "--history", "50"], "data", live), live[1]);
assert.equal(attached(["hc", "attach", "api-1"], null, live), live[2]); // by name, local
assert.equal(attached(["/bin/bash"], "data", live), null); // detached: the shell itself
assert.equal(attached(["hc", "ls"], "data", live), null);
console.log("ok");
