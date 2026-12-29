import { useEffect, useState, useSyncExternalStore } from "react";
import { getVersion } from "@tauri-apps/api/app";
import { invoke, isTauri } from "@tauri-apps/api/core";
import { Accordion } from "../../shared/design-system/ui/Accordion";
import {
  buildIdentity,
  describeBuildIdentity,
  type BuildIdentity,
} from "../../shared/build-identity";
import { Button } from "../../shared/design-system/ui/Button";
import { EmptyState } from "../../shared/design-system/ui/EmptyState";
import { ArrowsClockwiseIcon } from "../../shared/design-system/icons";
import { Header } from "../../shared/design-system/ui/Header";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { Select } from "../../shared/design-system/ui/Select";
import type { Updates } from "./updates";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    idle: {
      id: "updates.settings.idle",
      defaultMessage: "Check if a new version is available.",
    },
    checking: {
      id: "updates.settings.checking",
      defaultMessage: "Checking for updates…",
    },
    upToDateChannel: {
      id: "updates.settings.upToDateChannel",
      defaultMessage: "No newer version is available on {channel}.",
    },
    upToDate: {
      id: "updates.settings.upToDate",
      defaultMessage: "You're on the latest version.",
    },
    unavailable: {
      id: "updates.settings.unavailable",
      defaultMessage:
        "Automatic updates aren't available on this build. Download the latest release manually.",
    },
    preparing: {
      id: "updates.settings.preparing",
      defaultMessage: "Preparing update…",
    },
    downloading: {
      id: "updates.settings.downloading",
      defaultMessage: "Downloading update…",
    },
    installing: {
      id: "updates.settings.installing",
      defaultMessage: "Installing update…",
    },
    ready: {
      id: "updates.settings.ready",
      defaultMessage: "Ready to install. Colmenis will restart.",
    },
    updateNow: {
      id: "updates.settings.updateNow",
      defaultMessage: "Update now",
    },
    retry: { id: "updates.settings.retry", defaultMessage: "Retry" },
    checkAgain: {
      id: "updates.settings.checkAgain",
      defaultMessage: "Check again",
    },
    check: {
      id: "updates.settings.check",
      defaultMessage: "Check for updates",
    },
    title: { id: "updates.settings.title", defaultMessage: "Software updates" },
    channel: {
      id: "updates.settings.channel",
      defaultMessage: "Update channel",
    },
    channelHint: {
      id: "updates.settings.channelHint",
      defaultMessage: "This build updates only from this channel.",
    },
    choose: {
      id: "updates.settings.choose",
      defaultMessage: "Choose a channel",
    },
    channelNote: {
      id: "updates.settings.channelNote",
      defaultMessage:
        "Changing channel does not install an update. Colmenis keeps this version until your channel has a newer one.",
    },
    version: {
      id: "updates.settings.version",
      defaultMessage: "Version {version}",
    },
    status: { id: "updates.settings.status", defaultMessage: "Update status" },
    failed: {
      id: "updates.settings.failed",
      defaultMessage: "Update failed: {message}",
    },
    buildDetails: {
      id: "updates.settings.buildDetails",
      defaultMessage: "Build details",
    },
    nativeSource: {
      id: "updates.settings.nativeSource",
      defaultMessage: "Native image source: {source}",
    },
    frontendSource: {
      id: "updates.settings.frontendSource",
      defaultMessage: "Loaded frontend source: {source}",
    },
  }),
);

export function UpdateSettings({
  updates,
  active,
}: {
  updates: Updates;
  active: boolean;
}) {
  const intl = activeIntl();
  const frontendIdentity = buildIdentity(
    import.meta.env.VITE_COLMENIS_FRONTEND_SOURCE_REVISION,
    import.meta.env.VITE_COLMENIS_FRONTEND_SOURCE_STATE,
  );
  const status = useSyncExternalStore(
    updates.subscribe,
    updates.snapshot,
    updates.snapshot,
  );
  const channel = useSyncExternalStore(
    updates.subscribe,
    updates.channelSnapshot,
    updates.channelSnapshot,
  );
  const selected = channel.channels.find(
    (option) => option.id === channel.selected,
  );
  useEffect(
    () => (active ? updates.showInline() : undefined),
    [active, updates],
  );
  // Browser builds have no native version; leave it unset there.
  const [version, setVersion] = useState<string | null>(null);
  const [nativeIdentity, setNativeIdentity] = useState<BuildIdentity>(() =>
    buildIdentity(null, null),
  );
  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    getVersion()
      .then((found) => {
        if (!cancelled) setVersion(found);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!isTauri()) return;
    let cancelled = false;
    invoke<BuildIdentity>("get_build_identity")
      .then((identity) => {
        if (!cancelled)
          setNativeIdentity(buildIdentity(identity?.revision, identity?.state));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);
  const pending = [
    "checking",
    "available",
    "downloading",
    "installing",
  ].includes(status.state);
  const statusText = {
    idle: intl.formatMessage(messages.idle),
    checking: intl.formatMessage(messages.checking),
    "up-to-date": selected
      ? intl.formatMessage(messages.upToDateChannel, {
          channel: selected.label,
        })
      : intl.formatMessage(messages.upToDate),
    unavailable: intl.formatMessage(messages.unavailable),
    available: intl.formatMessage(messages.preparing),
    downloading: intl.formatMessage(messages.downloading),
    installing: intl.formatMessage(messages.installing),
    ready: intl.formatMessage(messages.ready),
    error: "",
  };
  const label =
    status.state === "ready" || status.state === "installing"
      ? intl.formatMessage(messages.updateNow)
      : status.state === "error"
        ? intl.formatMessage(messages.retry)
        : status.state === "up-to-date" || status.state === "unavailable"
          ? intl.formatMessage(messages.checkAgain)
          : intl.formatMessage(messages.check);
  return (
    <section aria-labelledby="update-settings-title">
      <Header
        id="update-settings-title"
        title={intl.formatMessage(messages.title)}
      />
      <div className="grid gap-section-gap">
        {channel.channels.length === 1 && selected && (
          <SettingsGroup>
            <PreferenceRow
              title={intl.formatMessage(messages.channel)}
              subtitle={intl.formatMessage(messages.channelHint)}
              trailing={selected.label}
            />
          </SettingsGroup>
        )}
        {channel.channels.length > 1 && (
          <SettingsGroup>
            <Select
              label={intl.formatMessage(messages.channel)}
              variant="preference"
              value={channel.selected}
              placeholder={intl.formatMessage(messages.choose)}
              description={intl.formatMessage(messages.channelNote)}
              error={channel.error}
              disabled={["available", "downloading", "installing"].includes(
                status.state,
              )}
              groups={[
                {
                  label: "",
                  options: channel.channels.map((option) => ({
                    value: option.id,
                    label: option.label,
                  })),
                },
              ]}
              onValueChange={updates.selectChannel}
            />
          </SettingsGroup>
        )}
        <EmptyState
          icon={<ArrowsClockwiseIcon />}
          title={
            version
              ? intl.formatMessage(messages.version, { version })
              : intl.formatMessage(messages.status)
          }
          description={
            <span role="status">
              {status.state === "error" ? (
                <span className="error">
                  {intl.formatMessage(messages.failed, {
                    message: status.message,
                  })}
                </span>
              ) : (
                statusText[status.state]
              )}
            </span>
          }
          action={
            <Button
              type="button"
              loading={pending}
              disabled={channel.channels.length > 0 && !channel.selected}
              onClick={() =>
                void (status.state === "ready"
                  ? updates.installAndRelaunch()
                  : updates.checkForUpdate())
              }
            >
              {label}
            </Button>
          }
        />
      </div>
      {isTauri() && (
        <Accordion
          variant="settings"
          items={[
            {
              value: "Build details",
              title: intl.formatMessage(messages.buildDetails),
              content: (
                <div className="grid gap-2 text-body-sm wrap-anywhere">
                  <p>
                    {intl.formatMessage(messages.nativeSource, {
                      source: describeBuildIdentity(nativeIdentity),
                    })}
                  </p>
                  <p>
                    {intl.formatMessage(messages.frontendSource, {
                      source: describeBuildIdentity(frontendIdentity),
                    })}
                  </p>
                </div>
              ),
            },
          ]}
        />
      )}
    </section>
  );
}
