import { useProfileGeneration } from "../../features/relay/react";
import { useEffect, useMemo, useSyncExternalStore } from "react";
import { useIdentityNames } from "../../features/identity-names/react";
import type { PanelProps } from "../../features/panels/service";
import { profileTarget } from "../../features/profiles/target";
import { selectProfiles } from "../../features/relay/profile-selection";
import type { RelaySession } from "../../features/relay/session";
import { Button } from "../../shared/design-system/ui/Button";
import { formatPublicKey } from "../../shared/identity/public-key";
import styles from "./Profiles.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    identity: {
      id: "profilePanel.agentIdentity",
      defaultMessage: "Agent identity",
    },
    managed: { id: "profilePanel.managedBy", defaultMessage: "Managed by" },
    you: { id: "profilePanel.nameYou", defaultMessage: "{name} (you)" },
    open: {
      id: "profilePanel.openOwnerProfile",
      defaultMessage: "Open owner profile: {name}",
    },
  }),
);

export function ProfileAgentIdentity({
  session,
  owner,
  viewer,
  context,
}: {
  session: RelaySession;
  owner: string;
  viewer: string | undefined;
  context: PanelProps["context"];
}) {
  return (
    <section
      aria-label={activeIntl().formatMessage(messages.identity)}
      className={styles.agentIdentity}
    >
      <h3 className="text-body">
        {activeIntl().formatMessage(messages.managed)}
      </h3>
      <OwnerLink
        session={session}
        owner={owner}
        self={owner === viewer}
        context={context}
      />
    </section>
  );
}

function OwnerLink({
  session,
  owner,
  self,
  context,
}: {
  session: RelaySession;
  owner: string;
  self: boolean;
  context: PanelProps["context"];
}) {
  const selection = useMemo(
    () => selectProfiles(session.profiles, [owner]),
    [session.profiles, owner],
  );
  const profiles = useSyncExternalStore(
    selection.subscribe,
    selection.snapshot,
    selection.snapshot,
  );
  const profileGeneration = useProfileGeneration(session.profiles);
  useEffect(() => {
    void profileGeneration;
    void session.profiles.ensure([owner], "background").catch(() => {});
  }, [session, owner, profileGeneration]);
  const identityName = useIdentityNames(session.names);
  const shown = identityName(
    owner,
    profiles.get(owner)?.name ?? formatPublicKey(owner) ?? owner,
  );
  const name = self
    ? activeIntl().formatMessage(messages.you, { name: shown })
    : shown;
  const target = profileTarget(owner);
  return (
    <div>
      {target && context?.canOpen(target) ? (
        <Button
          size="compact"
          variant="ghost"
          aria-label={activeIntl().formatMessage(messages.open, { name })}
          onClick={() => (context.push ?? context.open)(target)}
        >
          {name}
        </Button>
      ) : (
        name
      )}
    </div>
  );
}
