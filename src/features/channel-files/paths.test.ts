import { expect, it } from "vitest";
import { listDirectory, nameProblem, pathProblem } from "./paths";
import type { FileEntry } from "./types";

const entry = (path: string, folder = false): FileEntry => ({
  path,
  name: path.slice(path.lastIndexOf("/") + 1),
  folder,
  sha256: "",
  size: 1,
  mime: "",
  uploadedBy: "",
  createdAt: 0,
  updatedAt: 0,
  indexState: "off",
});

it("shows implicit folders, empty folders and files directly in a folder", () => {
  const entries = [
    entry("/readme.md"),
    entry("/contracts/2026/acme.pdf"),
    entry("/contracts/old.pdf"),
    entry("/empty", true),
  ];
  const root = listDirectory(entries, "/");
  expect(root.folders.map((f) => f.name)).toEqual(["contracts", "empty"]);
  expect(root.files.map((f) => f.name)).toEqual(["readme.md"]);
  const inner = listDirectory(entries, "/contracts");
  expect(inner.folders.map((f) => f.path)).toEqual(["/contracts/2026"]);
  expect(inner.files.map((f) => f.name)).toEqual(["old.pdf"]);
});

it("applies the relay's path rules", () => {
  expect(pathProblem("/a/b.txt")).toBeUndefined();
  for (const bad of [
    "a/b",
    "/",
    "/a/../b",
    "/a/./b",
    "/a//b",
    "/a\nb",
    `/${"x".repeat(256)}`,
  ])
    expect(pathProblem(bad), bad).toBeDefined();
  expect(nameProblem("a/b")).toBeDefined();
  expect(nameProblem("  ")).toBeDefined();
  expect(nameProblem("acme.pdf")).toBeUndefined();
});
