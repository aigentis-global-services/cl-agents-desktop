import type {
  ChannelLinkSource,
  RequestLinkProps,
} from "../../../features/channel-links/service";
import { communityHost } from "../../../features/messages/community-host";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { activeIntl } from "../../../i18n/intl";
import { commonText } from "../admin/common-text";
import { ErrorLine } from "../admin/parts";
import { useLoad } from "../admin/use-load";
import type { OrganizationsClient } from "../organizations/client";
import type { ChannelLinksClient } from "./client";
import { failureText, RequestLinkDialog } from "./RequestLinkDialog";
import type { ChannelLinksStore } from "./store";
import { linkText } from "./text";

/** How the app's channel menus reach Builderlab's channel links. */
export function channelLinkSource({
  client,
  store,
  organizations,
  join,
}: {
  client: ChannelLinksClient;
  store: ChannelLinksStore;
  organizations: Pick<OrganizationsClient, "joined">;
  join(relayUrl: string): void;
}): ChannelLinkSource {
  /** The dialog opened from a channel: Builderlab names the community by its
   * id, found among the account's communities. */
  function RequestLink({
    communityUrl,
    channelId,
    channelName,
    onClose,
  }: RequestLinkProps) {
    const intl = activeIntl();
    const found = useLoad(async (signal) => {
      const host = communityHost(communityUrl);
      const read = await organizations.joined(signal);
      return read?.communities.find((c) => c.host === host) ?? null;
    }, communityUrl);
    const community =
      found.state.kind === "ready" ? found.state.value : undefined;
    if (community)
      return (
        <RequestLinkDialog
          client={client}
          hostCommunityId={community.id}
          communityName={community.name}
          channel={{ id: channelId, name: channelName }}
          mayAllowKnowledge={community.role === "admin"}
          onClose={onClose}
          onSent={onClose}
        />
      );
    return (
      <Dialog
        open
        onOpenChange={(open) => !open && onClose()}
        title={intl.formatMessage(linkText.requestTitle)}
        actions={
          <Button onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
        }
      >
        {found.state.kind === "loading" ? (
          <LoadingRegion pending label={intl.formatMessage(linkText.loading)}>
            <div className="min-h-16" />
          </LoadingRegion>
        ) : found.state.kind === "failed" ? (
          <ErrorLine
            error={found.state.error}
            message={failureText(found.state.error)}
          />
        ) : (
          <p role="alert" className="m-0 text-body-sm">
            {intl.formatMessage(linkText.notInCommunity)}
          </p>
        )}
      </Dialog>
    );
  }
  return {
    id: "builderlab",
    subscribe: store.subscribe,
    available: store.available,
    RequestLink,
    shared: store.shared,
    join,
    loadParticipants: store.loadParticipants,
    participants: store.participants,
  };
}
