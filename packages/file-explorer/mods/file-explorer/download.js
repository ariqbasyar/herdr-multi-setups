// Added in herdr-multi-setups (not part of upstream Herdr Power Tools).
// "Download…": copy files or folders, from this computer or a remote machine,
// into a folder picked on this computer. Remote ones go over scp, through the
// same ssh target Herdr uses for that machine (`hc machine ls`).

import { exec, hc } from "herdr";

// The ssh target of a Herdr machine name ("data", "data-ariq" -> "data"),
// or an error for one reached another way (`--via`).
export function sshTarget(machines, on) {
  const m = machines.find((x) => x.name === on);
  if (!m) return { error: `No machine named “${on}”` };
  if (m.via) return { error: `“${on}” isn't reached over ssh, so it can't be downloaded from` };
  return { target: m.target };
}

const base = (p) => p.replace(/\/+$/, "").split("/").pop();

// Copies each absolute path (on `on`, null: this computer) into `dest`.
// Resolves with { done: [name], missed: [{ name, error }] }. Never overwrites.
export async function download(paths, on, dest) {
  const done = [], missed = [];
  let target = null;
  if (on) {
    const r = await hc(["machine", "ls", "--json"]);
    const found = r.code === 0 ? sshTarget(JSON.parse(r.stdout).machines ?? [], on) : { error: r.stderr.trim() || "hc machine ls failed" };
    if (found.error) return { done, missed: paths.map((p) => ({ name: base(p), error: found.error })) };
    target = found.target;
  }
  for (const path of paths) {
    const name = base(path), to = `${dest}/${name}`;
    if ((await exec("/bin/test", ["-e", to])).code === 0) {
      missed.push({ name, error: `“${name}” already exists in ${dest}` });
      continue;
    }
    // shortcut: exec stops at 10 minutes, so a very large folder can be cut off; use rsync in a terminal for those.
    const r = target
      ? await exec("scp", ["-r", "-q", "-o", "BatchMode=yes", `${target}:${path}`, to], { timeout: 600000 }).catch((e) => ({ code: 1, stderr: String(e?.message ?? e) }))
      : await exec("/bin/cp", ["-R", path, to], { timeout: 600000 }).catch((e) => ({ code: 1, stderr: String(e?.message ?? e) }));
    if (r.code === 0) done.push(name);
    else missed.push({ name, error: r.stderr.trim() || "It could not be copied" });
  }
  return { done, missed };
}
