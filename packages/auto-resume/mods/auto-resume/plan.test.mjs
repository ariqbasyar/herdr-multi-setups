import assert from "node:assert/strict";
import { decide, command, isShell, folder } from "./plan.js";

const rec = { terminal: "t7", session_id: "s1", cwd: "/p", config_dir: null, ancestors: [500, 400], at: 1000 };
const shell = (pid) => ({ state: "live", pid, foreground: { argv: ["/bin/zsh", "-l"] } });

assert.equal(decide(rec, shell(900), 2000), "resume"); // fresh shell after a reboot
assert.equal(decide(rec, shell(500), 2000), "drop"); // same shell: Claude died, not a reboot
assert.equal(decide(rec, { state: "live", pid: 900, foreground: { argv: ["claude"] } }, 2000), "wait");
assert.equal(decide(rec, null, 2000), "wait"); // not back yet
assert.equal(decide(rec, null, 1000 + 8 * 24 * 3600), "drop"); // gone for over a week
assert.equal(decide(rec, { state: "finished", pid: 1 }, 2000), "wait");

assert.ok(isShell(["-bash"]) && isShell(["/usr/bin/fish"]) && !isShell(["hc", "attach"]));
assert.equal(command(rec), "cd '/p' && claude --resume 's1'");
assert.equal(command({ ...rec, cwd: "/it's", config_dir: "/srv/a" }), "cd '/it'\\''s' && env CLAUDE_CONFIG_DIR='/srv/a' claude --resume 's1'");
assert.equal(folder(null), ".local/state/herdr-auto-resume/default");
assert.equal(folder("ariq"), ".local/state/herdr-auto-resume/ariq");
console.log("ok");
