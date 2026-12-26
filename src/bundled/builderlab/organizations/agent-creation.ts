/** Who may create agents in a community (COL-446, guided agent creation D93). */
export type AgentCreationMode = "everyone" | "selected" | "admins";

/** A person of a community, as the agent creation settings name them. */
export type CommunityPerson = Readonly<{
  userId: string;
  email?: string;
  name?: string;
  role: string;
}>;

/** How agents of a community make channels (COL-450, ADR D98): `draft` asks
 * the person who requested one to accept it; `direct` lets agents create it. */
export type AgentChannelCreation = "draft" | "direct";

export type AgentCreation = Readonly<{
  communityId: string;
  mode: AgentCreationMode;
  channelCreation: AgentChannelCreation;
  /** The members marked as creators, whatever the mode. */
  creators: readonly CommunityPerson[];
}>;

export type CommunityPeoplePage = Readonly<{
  members: readonly CommunityPerson[];
  nextCursor?: string;
}>;

const MODES: readonly AgentCreationMode[] = ["everyone", "selected", "admins"];

const text = (value: unknown) =>
  typeof value === "string" && value.trim() ? value : undefined;

/** A person row, or undefined for one without an id. */
export function parsePerson(row: unknown): CommunityPerson | undefined {
  if (!row || typeof row !== "object") return undefined;
  const value = row as Record<string, unknown>;
  const userId = text(value.user_id);
  if (!userId) return undefined;
  const email = text(value.email);
  const name = text(value.name);
  return {
    userId,
    ...(email ? { email } : {}),
    ...(name ? { name } : {}),
    role: text(value.role) ?? "member",
  };
}

export function parsePeople(rows: unknown): CommunityPerson[] {
  if (!Array.isArray(rows)) return [];
  return rows.flatMap((row) => {
    const person = parsePerson(row);
    return person ? [person] : [];
  });
}

/** The `settings` of `agent-creation/get|update`, or undefined when unreadable. */
export function parseAgentCreation(value: unknown): AgentCreation | undefined {
  const settings = (value as { settings?: unknown } | undefined)?.settings;
  if (!settings || typeof settings !== "object") return undefined;
  const raw = settings as Record<string, unknown>;
  const communityId = text(raw.community_id);
  const mode = MODES.find((candidate) => candidate === raw.agent_creation);
  if (!communityId || !mode) return undefined;
  return {
    communityId,
    mode,
    // An older server does not send it, and drafts are its behavior.
    channelCreation:
      raw.agent_channel_creation === "direct" ? "direct" : "draft",
    creators: parsePeople(raw.agent_creators),
  };
}
