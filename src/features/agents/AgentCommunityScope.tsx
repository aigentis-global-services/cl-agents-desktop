import { useSyncExternalStore, type ComponentProps } from "react";
import { Avatar } from "../../shared/design-system/ui/Avatar";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { Button } from "../../shared/design-system/ui/Button";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPopup,
} from "../../shared/design-system/ui/Popover";
import { communityPresentation } from "../communities/community-icon";
import type { CommunityReader } from "../communities/service";
import type { Agent, Agents } from "./service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    agentsHint: {
      id: "agents.communityScope.agentsHint",
      defaultMessage:
        "These are your agents imported into this community on this device.",
    },
    memoryHint: {
      id: "agents.communityScope.memoryHint",
      defaultMessage:
        "Memories are specific to this community and aren’t shared with other communities.",
    },
    avatarHint: {
      id: "agents.communityScope.avatarHint",
      defaultMessage:
        "This avatar is specific to this community and isn’t shared with other communities.",
    },
    onlyInName: {
      id: "agents.communityScope.onlyInName",
      defaultMessage: "Only in {name}",
    },
    onlyIn: { id: "agents.communityScope.onlyIn", defaultMessage: "Only in" },
    scopeName: {
      id: "agents.communityScope.scopeName",
      defaultMessage:
        "{scope, select, Agents {Agents} Memory {Memory} other {Avatar}} scope: {name}",
    },
    scope: {
      id: "agents.communityScope.scope",
      defaultMessage:
        "{scope, select, Agents {Agents} Memory {Memory} other {Avatar}} scope",
    },
  }),
);

export type AgentScopeReader = Pick<Agents, "subscribe" | "memberships">;

const noSubscribe = () => () => {};
const descriptions = {
  Agents: () => t(txt.agentsHint),
  Memory: () => t(txt.memoryHint),
  Avatar: () => t(txt.avatarHint),
};

/** Count remaining memberships, including offline rows, only for local agents.
 * Other agents keep their hints because their full membership set is unknown. */
export function useAgentScopeCommunity(
  agent: Pick<Agent, "pubkey" | "relay" | "place">,
  agents: AgentScopeReader,
  communities: CommunityReader | undefined,
) {
  const several = useSyncExternalStore(
    agents.subscribe,
    () =>
      agents.memberships(agent.pubkey).filter((item) => !item.deleting).length >
      1,
  );
  const known = useSyncExternalStore(
    communities?.subscribe ?? noSubscribe,
    () => communities?.snapshot(),
  );
  return (agent.place !== "here" || several) && agent.relay
    ? communityPresentation(agent.relay, known?.memberships)
    : undefined;
}

export function AgentCommunityScope({
  community,
  scope,
  open,
  onOpenChange,
}: {
  community: ReturnType<typeof communityPresentation> | undefined;
  scope: keyof typeof descriptions;
  open?: boolean | undefined;
  onOpenChange?: ComponentProps<typeof PopoverRoot>["onOpenChange"];
}) {
  if (!community) return null;
  const { name, src } = community;
  return (
    <PopoverRoot open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger
        openOnHover="preview"
        render={
          scope === "Avatar" ? (
            <Button
              variant="plain"
              size="inline"
              aria-label={t(txt.onlyInName, { name })}
              style={{ maxWidth: "100%" }}
            >
              <span className="flex min-w-0 flex-wrap items-center gap-2 text-subtle">
                {t(txt.onlyIn)}{" "}
                <Avatar
                  src={src}
                  alt=""
                  fallback={name}
                  shape="squircle"
                  size="compact"
                />
                <span className="min-w-0 break-words">{name}</span>
              </span>
            </Button>
          ) : (
            <IconButton
              aria-label={t(txt.scopeName, { scope, name })}
              variant="avatar"
              shape="squircle"
              size="xs"
              icon={
                <span className="inline-flex h-4 w-4">
                  <Avatar
                    src={src}
                    alt=""
                    fallback={name}
                    shape="squircle"
                    size="fill"
                  />
                </span>
              }
            />
          )
        }
      />
      <PopoverPopup
        side={scope === "Avatar" ? "bottom" : "top"}
        align={scope === "Avatar" ? "start" : "center"}
        aria-label={t(txt.scope, { scope })}
      >
        <div className="mb-2 flex items-center gap-2 text-body-sm">
          <Avatar
            src={src}
            alt=""
            fallback={name}
            shape="squircle"
            size="small"
          />
          <span className="min-w-0 break-words">{name}</span>
        </div>
        <p className="m-0 text-body-sm text-subtle">{descriptions[scope]()}</p>
      </PopoverPopup>
    </PopoverRoot>
  );
}
