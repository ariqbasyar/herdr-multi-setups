// Auto-resume: after a reboot, start Claude Code again in the panes it was
// running in. Draws nothing; mount it in any always-present block.
//
// The hook (packages/auto-resume/hook) records each Claude session's terminal
// on every machine, and forgets it when the person exits Claude themselves.
// Here, every 20 s, each machine's records are read; a record whose terminal
// is back as a *new* shell (a reboot or a lost terminal) gets
// `cd <folder> && claude --resume <id>` typed into it, once, and is dropped.
// Codex needs none of this: it tells herdr-core how to resume it.

import { View, div } from "gpui-kit";
import { exec, hc, notify, checking } from "herdr";
import { decide, command, folder } from "./plan.js";

const EVERY_MS = 20000;

export default class AutoResume extends View {
  init(_props, cx) {
    this.busy = false;
    if (checking()) return;
    cx.timer.every(EVERY_MS, () => this.sweep());
    this.sweep();
  }

  async sweep() {
    if (this.busy) return;
    this.busy = true;
    try {
      const ls = await hc(["machine", "ls", "--json"]);
      const machines = ls.code === 0 ? JSON.parse(ls.stdout).machines ?? [] : [];
      const targets = [{ on: null, session: "default" }, ...machines.filter((m) => m.state === "connected" && !m.temporary).map((m) => ({ on: m.name, session: m.session }))];
      for (const m of targets) await this.machine(m).catch(() => {});
    } finally {
      this.busy = false;
    }
  }

  async machine({ on, session }) {
    const dir = `$HOME/${folder(session)}`;
    const r = await exec("sh", ["-c", `for f in "${dir}"/t*.json; do [ -f "$f" ] && cat "$f" && echo; done; true`], { on, timeout: 10000 });
    const records = r.stdout.split("\n").filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
    const now = Math.floor(Date.now() / 1000);
    for (const rec of records) {
      if (!/^t[0-9a-z]+$/.test(rec.terminal ?? "")) continue;
      const address = on ? `${on}/${rec.terminal}` : rec.terminal;
      const got = await hc(["get", address, "--json"]);
      const term = got.code === 0 ? JSON.parse(got.stdout) : null;
      const what = decide(rec, term, now);
      if (what === "wait") continue;
      // Dropped first, so a failed or repeated sweep never types it twice.
      await exec("sh", ["-c", `rm -f "$HOME/${folder(session)}/$1.json"`, "sh", rec.terminal], { on }).catch(() => {});
      if (what === "resume") {
        const sent = await hc(["send", address, command(rec)]);
        if (sent.code === 0) notify({ title: "Resumed Claude", body: `${address} · ${rec.cwd}` });
      }
    }
  }

  render() {
    return div();
  }
}
