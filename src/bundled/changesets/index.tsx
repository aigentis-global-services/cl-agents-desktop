import { isTauri } from "@tauri-apps/api/core";
import type { PluginModule } from "../../plugins/api";
import { createGit } from "./git";
import { ChangesetPanel } from "./Panel";
import { TurnCards } from "./Card";
import { parseTarget } from "./target";
import { createTurns } from "./turns";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    changedFiles: {
      id: "changesets.changedFiles",
      defaultMessage: "Changed files",
    },
    changes: { id: "changesets.panelTitle", defaultMessage: "Changes" },
  }),
);

export const inject = ["panels", "host", "conversation", "relay"];
export const apply: PluginModule["apply"] = (ctx) => {
  const { host } = ctx;
  if (!isTauri() || !host.spawn) return;
  const turns = createTurns(createGit(host.spawn.bind(host)));
  ctx.effect(() => {
    let release: (() => void) | undefined;
    let bound: unknown;
    const bind = () => {
      const connection = ctx.relay.snapshot();
      const next =
        connection.status === "ready" ? connection.session : undefined;
      if (next === bound) return;
      release?.();
      bound = next;
      release = next && turns.watch(next, connection.origin);
    };
    const stop = ctx.relay.subscribe(bind);
    bind();
    return () => {
      stop();
      release?.();
      turns.flush();
    };
  });
  ctx.conversation.registerAccessory({
    id: "changes",
    title: activeIntl().formatMessage(messages.changedFiles),
    placement: "message",
    component: (props) => <TurnCards {...props} turns={turns} />,
  });
  ctx.panels.register({
    id: "changes",
    title: activeIntl().formatMessage(messages.changes),
    matches: (url) => !!parseTarget(url),
    component: ({ target }) => <ChangesetPanel target={target} turns={turns} />,
  });
};
