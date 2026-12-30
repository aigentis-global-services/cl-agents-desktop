import type { ReactNode } from "react";
import { CloudIcon } from "../../shared/design-system/icons";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "./text";

const txt = plain(
  defineMessages({
    remote: {
      id: "agents.executionNote.remote",
      defaultMessage: "Remote agent",
    },
    builderlab: {
      id: "agents.executionNote.builderlab",
      defaultMessage: "Runs on a Builderlab machine",
    },
  }),
);

/** Execution guidance sits outside the settings container it explains. */
export function AgentExecutionNote({
  runtime,
  description,
}: {
  runtime?: string;
  description?: ReactNode;
}) {
  // Keep the cue compact; the composer explains where remote work happens.
  return (
    <div role="note">
      <SettingsGroup>
        <PreferenceRow
          icon={<CloudIcon />}
          title={t(txt.remote)}
          subtitle={
            description ??
            (runtime === "block.builderlab/builderlab"
              ? t(txt.builderlab)
              : undefined)
          }
        />
      </SettingsGroup>
    </div>
  );
}
