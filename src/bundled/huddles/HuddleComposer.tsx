import { MentionModelsContext } from "../../features/agents/react";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { createHuddleComposerClient } from "../../features/huddle/composer-client";
import { MessageComposer } from "../../features/messages/MessageComposer";
import { huddleComposerExtensions } from "./composer-extensions";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    everyone: {
      id: "huddles.everyone",
      defaultMessage: "Everyone in this Huddle",
    },
    message: {
      id: "huddles.messageThis",
      defaultMessage: "Message this Huddle",
    },
    loading: {
      id: "huddles.loadingComposer",
      defaultMessage: "Loading composer…",
    },
  }),
);

export function useHuddleComposer(token: string | undefined) {
  const [client, setClient] =
    useState<ReturnType<typeof createHuddleComposerClient>>();
  useEffect(() => {
    if (!token) {
      setClient(undefined);
      return;
    }
    const next = createHuddleComposerClient(token);
    setClient(next);
    return () => next.dispose();
  }, [token]);
  return client ? <ConnectedComposer client={client} /> : null;
}
function ConnectedComposer({
  client,
}: {
  client: ReturnType<typeof createHuddleComposerClient>;
}) {
  useSyncExternalStore(client.subscribe, client.revision);
  const { session, data, error } = client.snapshot();
  const modelRevision = data?.modelRevision;
  const models = useMemo(() => {
    void modelRevision;
    return (keys: readonly string[]) => client.models(keys);
  }, [client, modelRevision]);
  const keys = JSON.stringify([data?.tools ?? [], data?.completions ?? []]);
  const extensions = useMemo(() => {
    const [tools, completions] = JSON.parse(keys) as [string[], string[]];
    return huddleComposerExtensions({
      tools,
      completions,
      gifRequests: client.gifs,
    });
  }, [keys, client]);
  if (error) return <p role="alert">{error}</p>;
  return session && data ? (
    <MentionModelsContext.Provider value={models}>
      <MessageComposer
        session={session}
        extensions={extensions}
        scope={data.scope}
        channelId={data.room}
        channelName="Huddle"
        forwardAudience={activeIntl().formatMessage(messages.everyone)}
        label={activeIntl().formatMessage(messages.message)}
        placeholder={activeIntl().formatMessage(messages.message)}
        disabled={!data.writable}
        editMessages={[]}
      />
    </MentionModelsContext.Provider>
  ) : (
    <p role="status">{activeIntl().formatMessage(messages.loading)}</p>
  );
}
