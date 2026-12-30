import { useEffect, useRef, useState } from "react";
import { useActiveLocale } from "../i18n/locale";
import { CommunityDialog } from "../features/communities/CommunityDialog";
import { CommunityRepositoriesSettings } from "./CommunityRepositoriesSettings";
import { DefaultLifetimeSettings } from "../features/solo/DefaultLifetimeSettings";
import { relayPartition } from "../features/relay/partition";
import type { Communities, Membership } from "../features/communities/service";
import { communityDestination } from "../features/communities/destination";
import {
  COMMUNITY_NAME_MAX_LENGTH,
  communityDefaultName,
} from "../features/communities/names";
import { Header } from "../shared/design-system/ui/Header";
import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { Field } from "../shared/design-system/ui/Field";
import { Input } from "../shared/design-system/ui/Input";
import { Button } from "../shared/design-system/ui/Button";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { useToastNotification } from "../shared/design-system/ui/Toast";
import { writeClipboardText } from "../shared/clipboard";
import { relayCacheUsage } from "../features/relay/partition-purge";
import { CopyLabel, useCopyFeedback } from "../shared/CopyFeedback";
import { formatFileSize } from "../features/messages/FileAttachment";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsCommunityLocalCopyFailed: {
      id: "settings.communityLocal.copyFailed",
      defaultMessage: "Couldn’t copy the URL. Select it and copy manually.",
    },
    settingsCommunityLocalCacheCleared: {
      id: "settings.communityLocal.cacheCleared",
      defaultMessage: "Cache cleared.",
    },
    settingsCommunityLocalClearFailed: {
      id: "settings.communityLocal.clearFailed",
      defaultMessage: "Couldn’t clear the cache. Try again.",
    },
    settingsCommunityLocalAccountUnavailable: {
      id: "settings.communityLocal.accountUnavailable",
      defaultMessage: "Your account is unavailable. Open Local settings again.",
    },
    settingsCommunityLocalSaveFailed: {
      id: "settings.communityLocal.saveFailed",
      defaultMessage: "Couldn’t save the display name. Try again.",
    },
    settingsCommunityLocalTitle: {
      id: "settings.communityLocal.title",
      defaultMessage: "Local settings",
    },
    settingsCommunityLocalSubtitle: {
      id: "settings.communityLocal.subtitle",
      defaultMessage: "Settings only apply on this device.",
    },
    settingsCommunityLocalDisplayName: {
      id: "settings.communityLocal.displayName",
      defaultMessage: "Display name",
    },
    settingsCommunityLocalDisplayNameDescription: {
      id: "settings.communityLocal.displayNameDescription",
      defaultMessage:
        "This name is only visible to you. Other users can’t see your display name for this community.",
    },
    settingsCommunityLocalResetName: {
      id: "settings.communityLocal.resetName",
      defaultMessage: "Reset name",
    },
    settingsCommunityLocalCancel: {
      id: "settings.communityLocal.cancel",
      defaultMessage: "Cancel",
    },
    settingsCommunityLocalSave: {
      id: "settings.communityLocal.save",
      defaultMessage: "Save",
    },
    settingsCommunityLocalSaved: {
      id: "settings.communityLocal.saved",
      defaultMessage: "Display name saved on this device.",
    },
    settingsCommunityLocalAddress: {
      id: "settings.communityLocal.address",
      defaultMessage: "Community address",
    },
    settingsCommunityLocalAddressDescription: {
      id: "settings.communityLocal.addressDescription",
      defaultMessage:
        "This is the relay URL you use to connect to this community.",
    },
    settingsCommunityLocalCopyUrl: {
      id: "settings.communityLocal.copyUrl",
      defaultMessage: "Copy URL",
    },
    settingsCommunityLocalEditConnection: {
      id: "settings.communityLocal.editConnection",
      defaultMessage: "Edit connection",
    },
    settingsCommunityLocalCached: {
      id: "settings.communityLocal.cached",
      defaultMessage: "Cached data",
    },
    settingsCommunityLocalCachedDescription: {
      id: "settings.communityLocal.cachedDescription",
      defaultMessage:
        "Channels, messages and images this device saved from this community. Colmenis loads them again as needed. Clearing also cancels uploads in progress.{uses, select, yes { Uses {size} on this device.} other {}}",
    },
    settingsCommunityLocalClearCache: {
      id: "settings.communityLocal.clearCache",
      defaultMessage: "Clear cache",
    },
  }),
);

const size = (bytes: number) => (bytes ? formatFileSize(bytes) : "0 MB");

const measureCache = (address: string, viewer: string | undefined) =>
  viewer ? relayCacheUsage(address, viewer) : Promise.resolve(undefined);

/** Captured viewer/community; never saves into a newly selected destination. */
export function CommunityLocalSettings({
  communities,
  community,
  viewer,
}: {
  communities: Communities;
  community: Membership;
  viewer: string | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const notify = useToastNotification();
  const { copied, copy, status } = useCopyFeedback();
  const address = communityDestination(community.id).url;
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState("");
  const copyUrl = async () => {
    if (copying) return;
    setCopying(true);
    setCopyError("");
    if ((await copy(() => writeClipboardText(address))) === "failed")
      setCopyError(
        intl.formatMessage(messages.settingsCommunityLocalCopyFailed),
      );
    setCopying(false);
  };
  const [usage, setUsage] = useState<number>();
  useEffect(() => {
    let alive = true;
    // The readout is optional; without it the row still clears.
    measureCache(address, viewer).then(
      (next) => alive && setUsage(next),
      () => alive && setUsage(undefined),
    );
    return () => {
      alive = false;
    };
  }, [address, viewer]);
  const [clearing, setClearing] = useState(false);
  const [clearError, setClearError] = useState("");
  const clearCache = async () => {
    if (clearing) return;
    setClearing(true);
    setClearError("");
    try {
      await communities.relay.clearCache();
      notify(
        intl.formatMessage(messages.settingsCommunityLocalCacheCleared),
        "success",
      );
    } catch {
      setClearError(
        intl.formatMessage(messages.settingsCommunityLocalClearFailed),
      );
    } finally {
      setClearing(false);
      measureCache(address, viewer).then(setUsage, () => setUsage(undefined));
    }
  };
  const [editingConnection, setEditingConnection] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const value = draft ?? community.localName ?? "";
  const changed = value.trim() !== (community.localName ?? "");
  const save = (value: string) => {
    setSaved(false);
    try {
      if (!viewer)
        throw new Error(
          intl.formatMessage(messages.settingsCommunityLocalAccountUnavailable),
        );
      communities.setLocalName(community.id, viewer, value);
      setDraft(null);
      setError("");
      setSaved(true);
      if (nameInput.current?.form?.contains(document.activeElement))
        nameInput.current.focus();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : intl.formatMessage(messages.settingsCommunityLocalSaveFailed),
      );
    }
  };
  return (
    <section aria-labelledby="community-local-settings-title">
      <Header
        id="community-local-settings-title"
        title={intl.formatMessage(messages.settingsCommunityLocalTitle)}
        subtitle={intl.formatMessage(messages.settingsCommunityLocalSubtitle)}
      />
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (changed) save(value);
        }}
      >
        <SettingsGroup layout="form">
          <Field
            label={intl.formatMessage(
              messages.settingsCommunityLocalDisplayName,
            )}
            description={intl.formatMessage(
              messages.settingsCommunityLocalDisplayNameDescription,
            )}
            error={error}
          >
            <Input
              ref={nameInput}
              value={value}
              placeholder={communityDefaultName(community)}
              maxLength={COMMUNITY_NAME_MAX_LENGTH}
              onValueChange={(value) => {
                setDraft(value);
                setError("");
                setSaved(false);
              }}
            />
          </Field>
          <div className="flex flex-wrap items-center justify-end gap-3">
            <Button
              type="button"
              variant="ghost"
              disabled={!community.localName && !draft}
              onClick={() => save("")}
            >
              {intl.formatMessage(messages.settingsCommunityLocalResetName)}
            </Button>
            <Button
              type="button"
              disabled={draft === null}
              onClick={() => {
                setDraft(null);
                setError("");
                setSaved(false);
                nameInput.current?.focus();
              }}
            >
              {intl.formatMessage(messages.settingsCommunityLocalCancel)}
            </Button>
            <Button type="submit" variant="primary" disabled={!changed}>
              {intl.formatMessage(messages.settingsCommunityLocalSave)}
            </Button>
          </div>
          {saved && (
            <p role="status" className="m-0 text-body-sm text-muted">
              {intl.formatMessage(messages.settingsCommunityLocalSaved)}
            </p>
          )}
        </SettingsGroup>
      </form>
      {viewer && (
        <div className="mt-section-gap">
          <DefaultLifetimeSettings scope={relayPartition(address, viewer)} />
        </div>
      )}
      <CommunityRepositoriesSettings
        communities={communities}
        community={community.id}
        viewer={viewer}
      />
      <div className="mt-section-gap">
        <SettingsGroup layout="form">
          <Field
            label={intl.formatMessage(messages.settingsCommunityLocalAddress)}
            description={intl.formatMessage(
              messages.settingsCommunityLocalAddressDescription,
            )}
          >
            <Input value={address} readOnly />
          </Field>
          {copyError && (
            <p role="alert" className="m-0 text-body-sm text-danger">
              {copyError}
            </p>
          )}
          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              size="xs"
              aria-label={intl.formatMessage(
                messages.settingsCommunityLocalCopyUrl,
              )}
              loading={copying}
              onClick={() => void copyUrl()}
            >
              <CopyLabel
                label={intl.formatMessage(
                  messages.settingsCommunityLocalCopyUrl,
                )}
                copied={copied}
              />
            </Button>
            {status}
            <Button
              type="button"
              size="xs"
              disabled={!viewer || !communities.snapshot().relayAvailable}
              onClick={() => setEditingConnection(true)}
            >
              {intl.formatMessage(
                messages.settingsCommunityLocalEditConnection,
              )}
            </Button>
          </div>
        </SettingsGroup>
      </div>
      <div className="mt-section-gap">
        <SettingsGroup>
          <PreferenceRow
            title={intl.formatMessage(messages.settingsCommunityLocalCached)}
            subtitle={intl.formatMessage(
              messages.settingsCommunityLocalCachedDescription,
              {
                uses: usage === undefined ? "no" : "yes",
                size: usage === undefined ? "" : size(usage),
              },
            )}
            trailing={
              <Button
                type="button"
                loading={clearing}
                onClick={() => void clearCache()}
              >
                {intl.formatMessage(messages.settingsCommunityLocalClearCache)}
              </Button>
            }
          />
          {clearError && (
            <p role="alert" className="colmenis-field-error">
              {clearError}
            </p>
          )}
        </SettingsGroup>
      </div>
      {editingConnection && (
        <CommunityDialog
          communities={communities}
          mode="join"
          connectionFrom={address}
          close={() => setEditingConnection(false)}
        />
      )}
    </section>
  );
}
