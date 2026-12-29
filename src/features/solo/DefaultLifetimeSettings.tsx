import { useState } from "react";
import {
  CHANNEL_DURATIONS,
  channelDurationLabel,
} from "../../bundled/channels/ChannelDurationField";
import { Select } from "../../shared/design-system/ui/Select";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { useDefaultLifetime, writeDefaultLifetime } from "./default-lifetime";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    label: {
      id: "solo.lifetime.default.label",
      defaultMessage: "New Solo chats",
    },
    description: {
      id: "solo.lifetime.default.description",
      defaultMessage:
        "Chats you start with New chat in this community begin with this lifetime. You can change it in a chat’s settings.",
    },
    ongoing: { id: "solo.lifetime.ongoing", defaultMessage: "Ongoing" },
    noArchive: {
      id: "solo.lifetime.noArchive",
      defaultMessage: "No automatic archive.",
    },
    temporary: {
      id: "solo.lifetime.temporary",
      defaultMessage: "Temporary, {duration}",
    },
    archivesAfter: {
      id: "solo.lifetime.archivesAfter",
      defaultMessage: "Archives after {duration} without activity.",
    },
    saveFailed: {
      id: "solo.lifetime.saveFailed",
      defaultMessage: "Couldn’t save this on this device. Try again.",
    },
  }),
);

/** The lifetime New chat starts Solo chats with, saved as soon as it
 * changes. The same choices as a chat's own lifetime setting. */
export function DefaultLifetimeSettings({ scope }: { scope: string }) {
  const ttlSeconds = useDefaultLifetime(scope);
  const [error, setError] = useState("");
  return (
    <SettingsGroup>
      <Select
        variant="preference"
        label={activeIntl().formatMessage(copy.label)}
        description={activeIntl().formatMessage(copy.description)}
        value={ttlSeconds === undefined ? "ongoing" : String(ttlSeconds)}
        valueLabel={
          ttlSeconds === undefined
            ? activeIntl().formatMessage(copy.ongoing)
            : activeIntl().formatMessage(copy.temporary, {
                duration: channelDurationLabel(ttlSeconds),
              })
        }
        error={error || undefined}
        groups={[
          {
            label: "",
            options: [
              {
                value: "ongoing",
                label: activeIntl().formatMessage(copy.ongoing),
                description: activeIntl().formatMessage(copy.noArchive),
              },
              ...CHANNEL_DURATIONS.map((seconds) => ({
                value: String(seconds),
                label: activeIntl().formatMessage(copy.temporary, {
                  duration: channelDurationLabel(seconds),
                }),
                description: activeIntl().formatMessage(copy.archivesAfter, {
                  duration: channelDurationLabel(seconds),
                }),
              })),
            ],
          },
        ]}
        onValueChange={(value) => {
          setError(
            writeDefaultLifetime(
              scope,
              value === "ongoing" ? undefined : Number(value),
            )
              ? ""
              : activeIntl().formatMessage(copy.saveFailed),
          );
        }}
      />
    </SettingsGroup>
  );
}
