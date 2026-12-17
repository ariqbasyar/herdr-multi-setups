// Pure decisions for auto-resume, testable with `node plan.test.mjs`.

const SHELLS = new Set(["sh", "bash", "zsh", "fish", "dash", "ksh", "nu"]);
const WEEK = 7 * 24 * 3600;

export const isShell = (argv) => SHELLS.has((argv?.[0] ?? "").split("/").pop().replace(/^-/, ""));

// What to do with one record, given its terminal as `hc get --json` shows it (null: not live).
//   "resume": the terminal came back as a fresh shell (a reboot): start Claude again
//   "drop":   the record is stale: Claude died in a shell that is still the same one, or it's old
//   "wait":   leave it (Claude is running there, or the terminal isn't back yet)
export function decide(record, term, now) {
  if (!term || term.state !== "live") return now - (record.at ?? 0) > WEEK ? "drop" : "wait";
  if (!isShell(term.foreground?.argv)) return "wait";
  if ((record.ancestors ?? []).includes(term.pid)) return "drop";
  return "resume";
}

const q = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;

// The line typed into the shell: back to the folder, then the same account's Claude.
export function command(record) {
  const env = record.config_dir ? `env CLAUDE_CONFIG_DIR=${q(record.config_dir)} ` : "";
  return `cd ${q(record.cwd)} && ${env}claude --resume ${q(record.session_id)}`;
}

// The record folder for an hc session ("default" when the machine has none).
export const folder = (session) => `.local/state/herdr-auto-resume/${session || "default"}`;
