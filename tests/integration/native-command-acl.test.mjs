import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const build = read("src-tauri/build.rs");
const commandList = build.match(
  /AppManifest::new\(\)\.commands\(&\[([\s\S]*?)\]/,
)?.[1];
assert.ok(commandList, "Tauri application command manifest must be found");
const commands = new Set(
  [...commandList.matchAll(/"([a-z_]+)"/g)].map((match) => match[1]),
);
const { permissions } = JSON.parse(read("src-tauri/capabilities/default.json"));

// Commands deliberately granted only to a narrower window capability.
const huddle = JSON.parse(read("src-tauri/capabilities/huddle.json"));
const windowScoped = new Map([
  ["huddle_window_watch", huddle],
  ["huddle_window_action", huddle],
]);

// Withdrawn from the app: its source stays, but nothing bundles it.
const withdrawn = join("src", "bundled", "mesh-compute");

function* sources(directory) {
  for (const entry of readdirSync(new URL(directory, root), {
    withFileTypes: true,
  })) {
    const path = join(directory, entry.name);
    if (path === withdrawn) continue;
    if (entry.isDirectory()) yield* sources(path);
    else if (/\.tsx?$/.test(path) && !/\.(test|spec)\./.test(path)) yield path;
  }
}

// Literal calls cover the native adapters. Dynamic wrappers remain covered by
// their behavior tests; this is not a runtime ACL evaluator.
test("literal frontend IPC commands are declared and allowed by the main capability", () => {
  const found = new Set();
  for (const path of sources("src")) {
    const source = read(path);
    if (!source.includes('"@tauri-apps/api/core"')) continue;
    for (const [, command] of source.matchAll(
      /\binvoke(?:<[^;]*?>)?\(\s*["']([a-z_]+)["']/g,
    )) {
      found.add(command);
      assert.ok(
        commands.has(command),
        `${path}: ${command} missing from AppManifest`,
      );
      const allowedBy = windowScoped.get(command)?.permissions ?? permissions;
      assert.ok(
        allowedBy.includes(`allow-${command.replaceAll("_", "-")}`),
        `${path}: ${command} missing from its capability`,
      );
    }
  }
  // Prevent accidental loss of coverage if the scanner stops matching.
  for (const command of [
    "browser_detach",
    "clipboard_write_text",
    "identity_restore",
    "relay_socket_close",
    "workspace_pick_folder",
  ]) {
    assert.ok(found.has(command), `scanner must find ${command}`);
  }
});

test("every declared app command has a main-window permission, including host stop", () => {
  for (const command of commands) {
    const scoped = windowScoped.get(command);
    if (scoped) {
      const allow = `allow-${command.replaceAll("_", "-")}`;
      assert.ok(
        scoped.permissions.includes(allow),
        `${command} missing from ${scoped.identifier}`,
      );
      assert.ok(
        !permissions.includes(allow),
        `${command} must stay out of main capability`,
      );
      continue;
    }
    assert.ok(
      permissions.includes(`allow-${command.replaceAll("_", "-")}`),
      `${command} missing from main capability`,
    );
  }
});

// Mesh would send prompts to other members' computers over relays aiGentis does
// not operate, so the app neither links its runtime nor exposes its commands.
test("the app links no Mesh runtime and grants no Mesh command", () => {
  assert.doesNotMatch(
    read("src-tauri/Cargo.toml"),
    /^colmenis-mesh-compute\b/m,
  );
  assert.deepEqual(
    [...commands].filter((name) => name.startsWith("mesh_compute_")),
    [],
  );
  for (const file of readdirSync(new URL("src-tauri/capabilities", root)))
    assert.doesNotMatch(
      read(`src-tauri/capabilities/${file}`),
      /mesh-compute/,
      file,
    );
});
