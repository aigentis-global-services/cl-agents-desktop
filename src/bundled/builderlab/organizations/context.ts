import type {
  CommunityScope,
  CommunityScopeState,
} from "../../../features/communities/scopes";
import type { BuilderlabSession, Credential } from "../session";
import type { OrganizationsClient } from "./client";
import {
  GUEST_OPTION,
  communityToOpen,
  listedOrigins,
  originOfHost,
  scopeState,
  type JoinedCommunity,
  type Organization,
} from "./model";

const KEY = "colmenis.builderlab.organizations";
/** Builderlab's own read copy is reconciled every five minutes. */
const REFRESH_MS = 5 * 60_000;
/** Origins remembered per account, so the saved record stays small. */
const MAX_SEEN = 500;

type Saved = { subject: string; active?: string; seen: string[] };
type Store = Pick<Storage, "getItem" | "setItem">;

const NOTHING: CommunityScopeState = Object.freeze({
  options: [],
  selected: undefined,
  hidden: new Set<string>(),
});

function readSaved(storage: Store, subject: string): Saved {
  try {
    const raw: unknown = JSON.parse(storage.getItem(KEY) ?? "null");
    if (raw && typeof raw === "object") {
      const value = raw as Record<string, unknown>;
      if (value.subject === subject)
        return {
          subject,
          ...(typeof value.active === "string" ? { active: value.active } : {}),
          seen: Array.isArray(value.seen)
            ? value.seen.filter(
                (entry): entry is string => typeof entry === "string",
              )
            : [],
        };
    }
  } catch {
    // An unreadable record starts over.
  }
  return { subject, seen: [] };
}

/**
 * The signed-in account's organizations and communities, and which
 * organization is active. The active organization is client state: choosing
 * another one needs no new sign-in, it only changes which communities the
 * switcher lists. It is read at sign-in, every five minutes and when the
 * window becomes visible, so a removed member or a new community shows up
 * without signing out. Where the server has no organizations, the scope is
 * empty and the switcher lists everything, as before.
 */
export function createOrganizationContext({
  client,
  session,
  storage = localStorage,
}: {
  client: OrganizationsClient;
  session: BuilderlabSession;
  storage?: Store;
}) {
  let disposed = false;
  let owner: Credential | undefined;
  let controller: AbortController | undefined;
  let saved: Saved | undefined;
  let organizations: readonly Organization[] = [];
  let joined: readonly JoinedCommunity[] = [];
  let truncated = false;
  let loaded = false;
  let current: CommunityScopeState = NOTHING;
  const listeners = new Set<() => void>();

  const publish = () => {
    current =
      loaded && saved
        ? scopeState(
            organizations,
            joined,
            saved.active,
            // A partial list says nothing about what is missing.
            new Set(truncated ? [] : saved.seen),
          )
        : NOTHING;
    for (const listener of [...listeners]) listener();
  };
  const persist = () => {
    if (!saved) return;
    try {
      storage.setItem(KEY, JSON.stringify(saved));
    } catch {
      // The choice lasts until the app closes.
    }
  };

  async function load(signal: AbortSignal) {
    try {
      const [orgs, list] = await Promise.all([
        client.organizations(signal),
        client.joined(signal),
      ]);
      signal.throwIfAborted();
      if (!orgs || !list || !saved) {
        loaded = false;
        return publish();
      }
      // Organizations that deny their members' access are not offered.
      organizations = orgs.filter(
        (org) => org.status !== "suspended" && org.status !== "offboarding",
      );
      joined = list.communities;
      truncated = list.truncated;
      // Remember every origin ever listed: one that disappears has lost access.
      saved = {
        ...saved,
        seen: [...new Set([...saved.seen, ...listedOrigins(joined)])].slice(
          -MAX_SEEN,
        ),
      };
      persist();
      loaded = true;
      publish();
    } catch {
      // Keeps what was read; the next trigger reads again.
    }
  }

  const refresh = () => {
    if (disposed || !controller) return;
    void load(controller.signal);
  };
  const onSession = () => {
    const signedIn = session.snapshot().status === "signed-in";
    if (!signedIn) {
      if (!owner) return;
      controller?.abort();
      controller = undefined;
      owner = undefined;
      saved = undefined;
      loaded = false;
      organizations = [];
      joined = [];
      return publish();
    }
    const credential = session.credential();
    if (credential === owner) return;
    controller?.abort();
    owner = credential;
    controller = new AbortController();
    saved = readSaved(storage, credential.account.subject);
    loaded = false;
    refresh();
  };
  const visible = () => {
    if (document.visibilityState === "visible") refresh();
  };
  const stop = session.subscribe(onSession);
  if (typeof document !== "undefined")
    document.addEventListener("visibilitychange", visible);
  const timer = setInterval(refresh, REFRESH_MS);
  onSession();

  const scope: CommunityScope = {
    id: "organizations",
    label: "Organization",
    state: () => current,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    select(optionId) {
      if (!loaded || !saved) return undefined;
      if (!current.options.some((option) => option.id === optionId))
        return undefined;
      saved = { ...saved, active: optionId };
      persist();
      publish();
      const target = communityToOpen(optionId, organizations, joined);
      return target ? originOfHost(target.host) : undefined;
    },
  };
  return {
    scope,
    /** The organization in use, or undefined while none is chosen or the
     * choice is guest access. */
    activeOrganization(): string | undefined {
      const selected = current.selected;
      return selected && selected !== GUEST_OPTION ? selected : undefined;
    },
    subscribe: scope.subscribe,
    refresh,
    dispose() {
      if (disposed) return;
      disposed = true;
      stop();
      controller?.abort();
      clearInterval(timer);
      if (typeof document !== "undefined")
        document.removeEventListener("visibilitychange", visible);
      listeners.clear();
    },
  };
}
export type OrganizationContext = ReturnType<typeof createOrganizationContext>;
