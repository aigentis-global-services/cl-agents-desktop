import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { Select } from "../../../shared/design-system/ui/Select";
import { Switch } from "../../../shared/design-system/ui/Switch";
import { LinkIcon } from "../../../shared/design-system/icons";
import { activeIntl } from "../../../i18n/intl";
import { commonText } from "../admin/common-text";
import type { AdminCommunity } from "../admin/communities";
import { ErrorLine } from "../admin/parts";
import { useLoad } from "../admin/use-load";
import { useSubmit } from "../admin/use-submit";
import {
  GUESTS_PER_LINK,
  LINKS_PER_CHANNEL,
  LINKS_PER_COMMUNITY,
  type ChannelLink,
  type ChannelLinksClient,
} from "./client";
import {
  failureText,
  RequestLinkDialog,
  type LinkableChannel,
} from "./RequestLinkDialog";
import { linkText, reasonText, statusText } from "./text";

const live = (link: ChannelLink) =>
  link.status === "pending" ||
  link.status === "active" ||
  link.status === "suspended";

type Asking =
  | { kind: "approve" | "revoke" | "knowledge"; link: ChannelLink }
  | { kind: "request" };

/** The channel links of one community: the channels it shares and the ones it
 * joins, with their approval, revocation and community knowledge. */
export function ChannelLinksView({
  client,
  communities,
  community,
  channelsOf,
}: {
  client: ChannelLinksClient;
  communities: readonly AdminCommunity[];
  /** The panel's chosen community; without one the view asks. */
  community: AdminCommunity | undefined;
  /** The channels of a community the app is connected to. */
  channelsOf?:
    | ((host: string) => readonly LinkableChannel[] | undefined)
    | undefined;
}) {
  const intl = activeIntl();
  const [picked, setPicked] = useState<string>();
  const current =
    community ?? communities.find((c) => c.id === picked) ?? communities[0];
  if (!current) return null;
  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(linkText.title)}
        subtitle={intl.formatMessage(linkText.subtitle)}
      />
      {!community && communities.length > 1 && (
        <Select
          variant="field"
          label={intl.formatMessage(commonText.community)}
          value={current.id}
          onValueChange={setPicked}
          groups={[
            {
              label: "",
              options: communities.map((c) => ({
                value: c.id,
                label: c.name,
              })),
            },
          ]}
        />
      )}
      <CommunityLinks
        key={current.id}
        client={client}
        community={current}
        channelsOf={channelsOf}
      />
    </div>
  );
}

function CommunityLinks({
  client,
  community,
  channelsOf,
}: {
  client: ChannelLinksClient;
  community: AdminCommunity;
  channelsOf:
    | ((host: string) => readonly LinkableChannel[] | undefined)
    | undefined;
}) {
  const intl = activeIntl();
  const links = useLoad(
    (signal) => client.list(community.id, signal),
    community.id,
  );
  const [asking, setAsking] = useState<Asking>();
  const toggle = useSubmit();
  const done = () => {
    setAsking(undefined);
    links.reload();
  };
  if (links.state.kind === "loading")
    return (
      <LoadingRegion pending label={intl.formatMessage(linkText.loading)}>
        <div className="min-h-16" />
      </LoadingRegion>
    );
  if (links.state.kind === "failed")
    return (
      <div className="grid gap-3">
        <ErrorLine
          error={links.state.error}
          message={failureText(links.state.error)}
        />
        <div>
          <Button onClick={links.reload}>
            {intl.formatMessage(commonText.tryAgain)}
          </Button>
        </div>
      </div>
    );
  const all = links.state.value;
  const outgoing = all.filter((l) => l.host.communityId === community.id);
  const incoming = all.filter((l) => l.host.communityId !== community.id);
  const list = (items: ChannelLink[], hosted: boolean, title: string) =>
    items.length > 0 && (
      <section className="grid gap-2" aria-label={title}>
        <h4 className="m-0 text-label-sm">{title}</h4>
        <ul className="m-0 grid list-none gap-2 p-0">
          {items.map((link) => (
            <LinkRow
              key={link.id}
              link={link}
              hosted={hosted}
              busy={toggle.pending}
              onApprove={() => setAsking({ kind: "approve", link })}
              onRevoke={() => setAsking({ kind: "revoke", link })}
              onKnowledge={(allow) => {
                if (allow) setAsking({ kind: "knowledge", link });
                else
                  void toggle
                    .run((signal) =>
                      client.setCommunityKnowledge(link.id, false, signal),
                    )
                    .then((ok) => ok && links.reload());
              }}
            />
          ))}
        </ul>
      </section>
    );
  return (
    <div className="grid gap-4">
      <p className="m-0 text-body-sm text-subtle">
        {intl.formatMessage(linkText.limits, {
          perChannel: LINKS_PER_CHANNEL,
          perCommunity: LINKS_PER_COMMUNITY,
          guests: GUESTS_PER_LINK,
        })}{" "}
        {intl.formatMessage(linkText.used, {
          count: outgoing.filter(live).length,
          perCommunity: LINKS_PER_COMMUNITY,
        })}
      </p>
      <div>
        <Button
          variant="prominent"
          onClick={() => setAsking({ kind: "request" })}
        >
          {intl.formatMessage(linkText.request)}
        </Button>
      </div>
      {toggle.error !== undefined && (
        <ErrorLine error={toggle.error} message={failureText(toggle.error)} />
      )}
      {all.length === 0 && (
        <EmptyState
          icon={<LinkIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(linkText.emptyTitle)}
          description={intl.formatMessage(linkText.emptyDescription)}
        />
      )}
      {list(outgoing, true, intl.formatMessage(linkText.outgoing))}
      {list(incoming, false, intl.formatMessage(linkText.incoming))}
      {asking?.kind === "request" && (
        <RequestLinkDialog
          client={client}
          hostCommunityId={community.id}
          communityName={community.name}
          channels={channelsOf?.(community.host)}
          mayAllowKnowledge
          onClose={() => setAsking(undefined)}
          onSent={done}
        />
      )}
      {asking?.kind === "approve" && (
        <ApproveLink
          client={client}
          link={asking.link}
          onClose={() => setAsking(undefined)}
          onDone={done}
        />
      )}
      {asking?.kind === "revoke" && (
        <ConfirmLink
          title={intl.formatMessage(
            asking.link.status === "pending"
              ? linkText.cancelTitle
              : linkText.revokeTitle,
            { channel: channelLabel(asking.link) },
          )}
          description={intl.formatMessage(
            asking.link.status === "pending"
              ? linkText.cancelDescription
              : linkText.revokeDescription,
          )}
          action={intl.formatMessage(
            asking.link.status === "pending"
              ? linkText.cancelRequest
              : linkText.revoke,
          )}
          write={(signal) => client.revoke(asking.link.id, signal)}
          onClose={() => setAsking(undefined)}
          onDone={done}
        />
      )}
      {asking?.kind === "knowledge" && (
        <ConfirmLink
          title={intl.formatMessage(linkText.knowledgeTitle)}
          description={intl.formatMessage(linkText.knowledgeWarning)}
          action={intl.formatMessage(linkText.knowledgeConfirm)}
          write={(signal) =>
            client.setCommunityKnowledge(asking.link.id, true, signal)
          }
          onClose={() => setAsking(undefined)}
          onDone={done}
        />
      )}
    </div>
  );
}

const channelLabel = (link: ChannelLink) =>
  link.channelName ?? link.channelId.slice(0, 8);

function LinkRow({
  link,
  hosted,
  busy,
  onApprove,
  onRevoke,
  onKnowledge,
}: {
  link: ChannelLink;
  hosted: boolean;
  busy: boolean;
  onApprove(): void;
  onRevoke(): void;
  onKnowledge(allow: boolean): void;
}) {
  const intl = activeIntl();
  const other = hosted ? link.partner : link.host;
  const mine = hosted ? link.hostApproved : link.partnerApproved;
  const reason = link.statusReason ? reasonText[link.statusReason] : undefined;
  return (
    <li
      aria-label={`#${channelLabel(link)}`}
      className="grid gap-2 rounded-lg border border-default p-3"
    >
      <p className="m-0 flex flex-wrap items-center gap-2 text-label-sm">
        <span className="break-words">#{channelLabel(link)}</span>
        <Badge tone={link.status === "active" ? "success" : "neutral"}>
          {intl.formatMessage(statusText[link.status])}
        </Badge>
      </p>
      <p className="m-0 break-words text-caption text-subtle">
        {intl.formatMessage(
          hosted ? linkText.partnerDetail : linkText.hostDetail,
          {
            community: other.communityName,
            organization: other.organizationName,
          },
        )}
        {" · "}
        {intl.formatMessage(linkText.guests, {
          count: link.guestCount,
          guests: GUESTS_PER_LINK,
        })}
      </p>
      {reason && (
        <p className="m-0 text-body-sm">{intl.formatMessage(reason)}</p>
      )}
      {link.status === "pending" && mine && (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(
            hosted ? linkText.waitingPartner : linkText.waitingHost,
          )}
        </p>
      )}
      {link.guestCapReached && (
        <p role="status" className="m-0 text-body-sm">
          {intl.formatMessage(linkText.capReached)}
        </p>
      )}
      {hosted && live(link) && (
        <Switch
          label={intl.formatMessage(linkText.knowledge)}
          checked={link.allowCommunityKnowledge}
          disabled={busy}
          onCheckedChange={onKnowledge}
        />
      )}
      {live(link) && (
        <div className="flex flex-wrap gap-2">
          {link.status === "pending" && !mine && (
            <Button size="sm" variant="prominent" onClick={onApprove}>
              {intl.formatMessage(linkText.approve)}
            </Button>
          )}
          <Button size="sm" variant="destructive" onClick={onRevoke}>
            {intl.formatMessage(
              link.status === "pending"
                ? linkText.cancelRequest
                : linkText.revoke,
            )}
          </Button>
        </div>
      )}
    </li>
  );
}

function ApproveLink({
  client,
  link,
  onClose,
  onDone,
}: {
  client: ChannelLinksClient;
  link: ChannelLink;
  onClose(): void;
  onDone(): void;
}) {
  const intl = activeIntl();
  const [accepted, setAccepted] = useState(false);
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(linkText.approveTitle, {
        channel: channelLabel(link),
      })}
      description={intl.formatMessage(linkText.approveDescription, {
        partner: `${link.partner.communityName} · ${link.partner.organizationName}`,
        host: `${link.host.communityName} · ${link.host.organizationName}`,
      })}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            variant="prominent"
            loading={pending}
            disabled={link.crossOrganization && !accepted}
            onClick={() =>
              void run((signal) =>
                client.approve(link.id, link.crossOrganization, signal),
              ).then((ok) => ok && onDone())
            }
          >
            {intl.formatMessage(linkText.approve)}
          </Button>
        </>
      }
    >
      <div className="grid gap-3">
        {link.crossOrganization && (
          <Checkbox
            label={intl.formatMessage(linkText.ownership)}
            checked={accepted}
            onCheckedChange={(checked) => setAccepted(checked)}
          />
        )}
        {error !== undefined && (
          <ErrorLine error={error} message={failureText(error)} />
        )}
      </div>
    </AlertDialog>
  );
}

function ConfirmLink({
  title,
  description,
  action,
  write,
  onClose,
  onDone,
}: {
  title: string;
  description: string;
  action: string;
  write(signal: AbortSignal): Promise<void>;
  onClose(): void;
  onDone(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={title}
      description={description}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(linkText.keep)}
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() => void run(write).then((ok) => ok && onDone())}
          >
            {action}
          </Button>
        </>
      }
    >
      {error !== undefined && (
        <ErrorLine error={error} message={failureText(error)} />
      )}
    </AlertDialog>
  );
}
