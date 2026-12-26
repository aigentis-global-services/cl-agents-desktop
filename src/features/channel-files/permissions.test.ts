import { expect, it } from "vitest";
import { filePermissions } from "./permissions";

const settings = (filesWrite: "members" | "admins") => ({
  filesWrite,
  knowledge: false,
});
const as = (
  role: "owner" | "admin" | "member" | "guest" | "bot" | undefined,
  filesWrite: "members" | "admins",
  archived = false,
) => filePermissions({ pubkey: "me", role, archived }, settings(filesWrite));

it("follows the relay's permission rules for channel files", () => {
  expect(as("admin", "admins")).toMatchObject({ write: true, manage: true });
  expect(as("owner", "members")).toMatchObject({ write: true, manage: true });
  expect(as("member", "members")).toMatchObject({ write: true, manage: false });
  expect(as("member", "admins")).toMatchObject({ write: false, manage: false });
  expect(as("guest", "members")).toMatchObject({ write: false, manage: false });
});

it("lets a member delete only their own files, an admin any", () => {
  const member = as("member", "members");
  expect(member.remove([{ uploadedBy: "me" }])).toBe(true);
  expect(member.remove([{ uploadedBy: "other" }])).toBe(false);
  expect(as("admin", "members").remove([{ uploadedBy: "other" }])).toBe(true);
  expect(as("guest", "members").remove([{ uploadedBy: "me" }])).toBe(false);
});

it("lets a member delete a folder only when it uploaded everything in it", () => {
  const member = as("member", "members");
  expect(member.remove([{ uploadedBy: "me" }, { uploadedBy: "me" }])).toBe(
    true,
  );
  expect(member.remove([{ uploadedBy: "me" }, { uploadedBy: "other" }])).toBe(
    false,
  );
  expect(member.remove([])).toBe(false);
});

it("gives agents and non-members no access", () => {
  expect(as("bot", "members")).toMatchObject({ read: false, write: false });
  expect(as(undefined, "members")).toMatchObject({ read: false, write: false });
  expect(as("guest", "members").read).toBe(true);
});

it("offers only reading while settings are unknown or the channel is archived", () => {
  const unknown = filePermissions(
    { pubkey: "me", role: "admin", archived: false },
    undefined,
  );
  expect(unknown.write).toBe(false);
  expect(as("admin", "members", true)).toMatchObject({
    write: false,
    manage: false,
  });
});
