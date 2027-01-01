// The Stop hook without the plugin: `bouncer on` keeps a copy of
// hooks/offer-on-done.mjs under BOUNCER_HOME/offer/, which Claude Code's user
// settings run (bin/offer.mjs). npx may clear the package's own folder at any
// time, so the hook cannot run from there.
//
// The copy runs the newest CLI on npm, and that CLI puts its own hook in the
// copy's place (`refreshCopy`, from bin/id.mjs), so one `npx
// @lunox-work/bouncer on` stays current. The plugin's hook does neither: it
// runs the CLI at the plugin's version, and Claude Code updates the plugin.

import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { HOME } from "./lib.mjs";

export const HOOK = join(dirname(fileURLToPath(import.meta.url)), "..", "hooks", "offer-on-done.mjs");
export const COPY = join(HOME, "offer", "offer-on-done.mjs");

/** The copy is this version's hook. */
export const copyIsCurrent = () => existsSync(COPY) && readFileSync(COPY, "utf8") === readFileSync(HOOK, "utf8");

/** Puts this version's hook in the copy's place, whole or not at all: a session may start it at any moment. */
export function writeCopy() {
  mkdirSync(dirname(COPY), { recursive: true });
  const next = `${COPY}.${process.pid}.tmp`;
  copyFileSync(HOOK, next);
  renameSync(next, COPY);
}

/** Brings an existing copy up to this version; never makes one, and never fails the check it runs in. */
export function refreshCopy() {
  try {
    if (existsSync(COPY) && !copyIsCurrent()) writeCopy();
  } catch {
    // the older copy still works
  }
}
