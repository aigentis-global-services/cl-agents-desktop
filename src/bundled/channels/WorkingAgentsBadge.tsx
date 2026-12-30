import { m, t } from "./messages";
import { TypingDots } from "../../shared/design-system/ui/TypingDots";
import type { Profile } from "../../features/relay/contracts";
import { publicKeyLabels } from "../../shared/identity/public-key";
import styles from "./Channels.module.css";

export function WorkingAgentsBadge({
  agents,
  profiles,
  channelName,
  waiting = false,
}: {
  agents: readonly string[];
  profiles: ReadonlyMap<string, Profile>;
  channelName: string;
  waiting?: boolean;
}) {
  if (!agents.length) return null;
  const labels = publicKeyLabels(agents);
  const name = (agent: string) =>
    profiles.get(agent)?.name ?? labels.get(agent) ?? t(m["activity.agent"]);
  return (
    <span
      className={`${styles.thinkingBadge} colmenis-arrive`}
      data-channel-working=""
      data-indicator-layer="working"
      role="img"
      aria-label={t(m["working.label"], {
        agents: agents.map(name).join(", "),
        waiting: waiting ? "yes" : "no",
        channelName,
      })}
    >
      <TypingDots state={waiting ? "waiting" : "working"} />
    </span>
  );
}
