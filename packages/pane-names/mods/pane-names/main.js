// Pane names: links a pane's name (right-click > Rename) and its hc terminal's
// name, so agents find a terminal by the name you see. Draws nothing; mount it
// in any block.
//
// - Rename a pane "Perf Review": its terminal gets the label name=perf-review
//   (`hc ls --label name=perf-review`). hc can't change a terminal's real name
//   after start, so a label is the closest.
// - Start `hc run --name perf-review ...`: the pane showing it is named perf-review.
// A pane whose shell is running `hc attach <t>` stands for <t>, so the name
// goes to the attached agent, not to the shell holding it. Detached, the
// pane stands for its shell again.

import { View, div } from "gpui-kit";
import { panes, run, hc, checking } from "herdr";
import { slug, address, attached, SHELLS } from "./names.js";

const EVERY_MS = 4000;

export default class PaneNames extends View {
  init(_props, cx) {
    this.seenName = new Map(); // terminal address -> hc name last seen
    this.seenPane = new Map(); // pane id -> pane name last seen
    this.busy = false;
    if (checking()) return;
    cx.timer.every(EVERY_MS, () => this.sync());
    this.sync();
  }

  async sync() {
    if (this.busy) return;
    this.busy = true;
    try {
      const r = await hc(["ls", "--json"]);
      if (r.code !== 0) return;
      const live = JSON.parse(r.stdout).terminals ?? [];
      const byAddr = new Map(live.map((t) => [t.address, t]));
      const named = live.some((t) => t.name);

      for (const p of panes()) {
        const own = p.terminal && byAddr.get(address(p));
        if (!own) continue;
        const paneName = p.name ?? null;
        const t = (await this.attachedTo(own, live, named || paneName !== (this.seenPane.get(p.pane) ?? null))) ?? own;
        const name = t.name ?? null;
        const paneChanged = paneName !== (this.seenPane.get(p.pane) ?? null);
        const nameChanged = name !== (this.seenName.get(t.address) ?? null);
        this.seenPane.set(p.pane, paneName);
        this.seenName.set(t.address, name);

        if (paneName && paneChanged && slug(paneName) && slug(paneName) !== name) {
          const given = await this.label(t.address, slug(paneName));
          if (given) this.seenName.set(t.address, given);
        } else if (name && nameChanged && (!paneName || slug(paneName) !== name)) {
          run("pane.rename", { pane: p.pane, name });
          this.seenPane.set(p.pane, name);
        }
      }
    } catch {
      // hc unreachable or a pane went away mid-sync: the next tick retries.
    } finally {
      this.busy = false;
    }
  }

  // What a shell pane is showing: the terminal its `hc attach` is on, if any.
  // Only asked when it can matter (a named terminal exists or the pane was renamed).
  async attachedTo(own, live, worth) {
    if (!worth || !SHELLS.has(own.agent)) return null;
    const r = await hc(["get", own.address, "--json"]);
    if (r.code !== 0) return null;
    const machine = own.address.includes("/") ? own.address.split("/")[0] : null;
    return attached(JSON.parse(r.stdout).foreground?.argv, machine, live);
  }

  // Names are unique among live terminals: on a clash try name-2 .. name-5.
  async label(addr, name) {
    for (const n of [name, ...[2, 3, 4, 5].map((i) => `${name.slice(0, 29)}-${i}`)]) {
      const r = await hc(["label", addr, `name=${n}`]);
      if (r.code === 0) return n;
    }
    return null;
  }

  render() {
    return div();
  }
}
