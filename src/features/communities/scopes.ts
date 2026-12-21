import { Service, type Context } from "@deepseek-ai/cordis";
import {
  createContributions,
  type Contribution,
} from "../../plugins/contributions";
import { communityDestination } from "./destination";

/** One choice of a community scope, such as one organization. */
export type CommunityScopeOption = Readonly<{
  id: string;
  label: string;
  description?: string;
}>;

/** What a scope shows now. A new object means something changed. */
export type CommunityScopeState = Readonly<{
  options: readonly CommunityScopeOption[];
  selected: string | undefined;
  /** Community origins (`https://host`) the switcher leaves out. */
  hidden: ReadonlySet<string>;
}>;

/**
 * A plugin's way of narrowing the community switcher to one choice among
 * several, such as the organization whose communities are listed. The host
 * shows one chooser above the list and hides the communities the scope names;
 * the plugin owns what the choices mean.
 */
export type CommunityScope = Readonly<{
  id: string;
  /** Names the chooser. */
  label: string;
  state(): CommunityScopeState;
  subscribe(listener: () => void): () => void;
  /** Picks an option. Returns the origin of the community to open next, when
   * the choice has one. */
  select(optionId: string): string | undefined;
}>;
export type RegisteredCommunityScope = Contribution<CommunityScope>;

export const NO_SCOPE_STATE: CommunityScopeState = Object.freeze({
  options: [],
  selected: undefined,
  hidden: new Set<string>(),
});

/** Whether a scope hides this saved community. An id that is not a community
 * address is never hidden. */
export function hiddenByScope(
  state: CommunityScopeState,
  membershipId: string,
): boolean {
  if (state.hidden.size === 0) return false;
  try {
    return state.hidden.has(communityDestination(membershipId).url);
  } catch {
    return false;
  }
}

export class CommunityScopesService extends Service {
  private readonly scopes;
  constructor(ctx: Context) {
    super(ctx, "communityScopes");
    this.scopes = createContributions<CommunityScope>(ctx);
  }
  snapshot = () => this.scopes.snapshot();
  subscribe = (listener: () => void) => this.scopes.subscribe(listener);
  register(scope: CommunityScope) {
    if (
      !scope ||
      !/^[a-z0-9][a-z0-9._-]*$/.test(scope.id) ||
      !scope.label?.trim() ||
      typeof scope.state !== "function" ||
      typeof scope.subscribe !== "function" ||
      typeof scope.select !== "function"
    )
      throw new Error(
        "A community scope needs an id, a label, state, subscribe and select",
      );
    return this.scopes.register(this.ctx, scope);
  }
}
declare module "@deepseek-ai/cordis" {
  interface Context {
    communityScopes: CommunityScopesService;
  }
}
