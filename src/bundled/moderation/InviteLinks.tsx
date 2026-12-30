import { useCallback, useEffect, useRef, useState } from "react";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import { Input } from "../../shared/design-system/ui/Input";
import { InputGroup } from "../../shared/design-system/ui/InputGroup";
import {
  listInvites,
  pastedInviteCode,
  revokeInvite,
  type InviteSummary,
} from "./api";
import styles from "./CommunityAdmin.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";
import type { MessageDescriptor } from "react-intl";
import { formatDate } from "../../i18n/format";

const messages = plain(
  defineMessages({
    notFound: {
      id: "moderation.inviteNotFound",
      defaultMessage: "No invite link in this community matches that link.",
    },
    notRevocable: {
      id: "moderation.inviteNotRevocable",
      defaultMessage:
        "This link can’t be revoked. It stops working when it expires or reaches its use limit.",
    },
    restricted: {
      id: "moderation.inviteRestricted",
      defaultMessage:
        "You can’t revoke invite links while you’re restricted in this community.",
    },
    active: { id: "moderation.statusActive", defaultMessage: "Active" },
    revoked: { id: "moderation.statusRevoked", defaultMessage: "Revoked" },
    expired: { id: "moderation.statusExpired", defaultMessage: "Expired" },
    exhausted: { id: "moderation.statusExhausted", defaultMessage: "Used up" },
    never: { id: "moderation.neverExpires", defaultMessage: "Never expires" },
    expiredAt: { id: "moderation.expiredAt", defaultMessage: "Expired {date}" },
    expiresAt: { id: "moderation.expiresAt", defaultMessage: "Expires {date}" },
    usesUnlimited: {
      id: "moderation.usesCount",
      defaultMessage: "{count, plural, one {# use} other {# uses}}",
    },
    usesOf: {
      id: "moderation.usesOf",
      defaultMessage: "{count} of {max} uses",
    },
    revokedNotice: {
      id: "moderation.inviteRevoked",
      defaultMessage: "Invite link revoked. People who already joined stay in.",
    },
    thisLink: { id: "moderation.thisLink", defaultMessage: "this link" },
    revokeLink: {
      id: "moderation.revokeLink",
      defaultMessage: "Revoke a link",
    },
    paste: {
      id: "moderation.pasteInvitePlaceholder",
      defaultMessage: "Paste an invite link",
    },
    revoke: { id: "moderation.revoke", defaultMessage: "Revoke" },
    inviteLinks: {
      id: "moderation.inviteLinks",
      defaultMessage: "Invite links",
    },
    retry: { id: "moderation.retry", defaultMessage: "Retry" },
    refresh: { id: "moderation.refresh", defaultMessage: "Refresh" },
    loading: {
      id: "moderation.loadingInvites",
      defaultMessage: "Loading invite links…",
    },
    none: {
      id: "moderation.noInvites",
      defaultMessage: "No invite links yet.",
    },
    linkLabel: {
      id: "moderation.linkLabel",
      defaultMessage: "Link {id} by {name}, created {date}",
    },
    revokeAria: {
      id: "moderation.revokeAria",
      defaultMessage: "Revoke {label}",
    },
    showMore: { id: "moderation.showMore", defaultMessage: "Show more" },
    revokeTitle: {
      id: "moderation.revokeTitle",
      defaultMessage: "Revoke {label}?",
    },
    revokeBody: {
      id: "moderation.revokeBody",
      defaultMessage:
        "Nobody new can join with it. People who already joined stay in.",
    },
    cancel: { id: "moderation.cancel", defaultMessage: "Cancel" },
  }),
);

const message = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);
// Exact relay revoke refusal codes, forwarded unchanged by the broker.
const REVOKE_REFUSALS: Record<string, MessageDescriptor> = {
  invite_not_found: messages.notFound,
  invite_not_revocable: messages.notRevocable,
  invite_restricted: messages.restricted,
};
const revokeMessage = (reason: unknown) => {
  const text = message(reason);
  const refusal = Object.hasOwn(REVOKE_REFUSALS, text)
    ? REVOKE_REFUSALS[text]
    : undefined;
  return refusal ? activeIntl().formatMessage(refusal) : text;
};
const STATUS: Record<InviteSummary["status"], MessageDescriptor> = {
  active: messages.active,
  revoked: messages.revoked,
  expired: messages.expired,
  exhausted: messages.exhausted,
};

/** How a link's expiry reads wherever it is shown. */
export function inviteExpiry(expiresAt: number | null) {
  if (expiresAt === null) return activeIntl().formatMessage(messages.never);
  const date = formatDate(expiresAt * 1000, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return activeIntl().formatMessage(
    expiresAt * 1000 <= Date.now() ? messages.expiredAt : messages.expiresAt,
    { date },
  );
}

const created = (at: number) =>
  formatDate(at * 1000, { dateStyle: "medium", timeStyle: "short" });

const uses = (invite: InviteSummary) =>
  invite.max_uses === null
    ? activeIntl().formatMessage(messages.usesUnlimited, {
        count: invite.use_count,
      })
    : activeIntl().formatMessage(messages.usesOf, {
        count: invite.use_count,
        max: invite.max_uses,
      });

/** The community's invite links, with revoking by row or by pasted link. */
export function InviteLinks({
  community,
  name,
  locked,
  active,
  visible,
}: {
  community: string;
  name(pubkey: string): string;
  locked: boolean;
  active(): boolean;
  /** Hidden while another tab shows; the list stays mounted so a revoke in flight lands here. */
  visible: boolean;
}) {
  const [list, setList] = useState<{
    invites: InviteSummary[];
    next: string | null;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [pasted, setPasted] = useState("");
  const [pending, setPending] = useState<
    { id: string; label: string } | { code: string; label: string } | null
  >(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState("");
  // Confirmed revocations by id; they win over any list read that raced them.
  const [revoked, setRevoked] = useState<Record<string, number>>({});
  const reads = useRef(0);
  // Pages on screen, so a refresh re-reads the same range.
  const loaded = useRef(0);
  const listRef = useRef<HTMLUListElement>(null);
  // A revoked row loses its Revoke button, so focus moves to the list instead.
  const [focusList, setFocusList] = useState(0);
  useEffect(() => {
    if (focusList) listRef.current?.focus();
  }, [focusList]);

  const load = useCallback(
    async (before?: string) => {
      const read = ++reads.current;
      setLoading(true);
      setError("");
      try {
        // Show more appends one page; a refresh re-reads every page already
        // loaded along the relay's cursors, and replaces the list only once all succeed.
        const pages = before ? 1 : Math.max(1, loaded.current);
        const rows: InviteSummary[] = [];
        let cursor = before;
        let next: string | null = null;
        let fetched = 0;
        do {
          const page = await listInvites(community, cursor);
          if (read !== reads.current) return;
          rows.push(...page.invites);
          next = page.next_before;
          cursor = next ?? undefined;
        } while (++fetched < pages && next);
        loaded.current = (before ? loaded.current : 0) + fetched;
        setList((shown) => {
          const invites = before ? [...(shown?.invites ?? []), ...rows] : rows;
          // One row per id, even if a link moved across a page boundary.
          const byId = new Map(invites.map((invite) => [invite.id, invite]));
          return { invites: [...byId.values()], next };
        });
      } catch (reason) {
        if (read === reads.current) setError(message(reason));
      } finally {
        if (read === reads.current) setLoading(false);
      }
    },
    [community],
  );
  useEffect(() => {
    if (visible) void load();
  }, [load, visible]);
  useEffect(
    () => () => {
      ++reads.current;
    },
    [],
  );
  // Leaving the tab drops an unsent confirmation, as Members does; a sent
  // attempt stays, so its failure shows on return.
  useEffect(() => {
    if (!visible && !revoking && !revokeError) setPending(null);
  }, [visible, revoking, revokeError]);

  const pastedCode = pasted.trim() ? pastedInviteCode(community, pasted) : null;
  const pastedError =
    pastedCode && "error" in pastedCode ? pastedCode.error : "";

  function close() {
    setPending(null);
    setRevokeError("");
  }

  async function revoke() {
    if (!pending || !active() || locked || revoking) return;
    setRevoking(true);
    setRevokeError("");
    setNotice("");
    try {
      const receipt = await revokeInvite(
        community,
        "id" in pending ? { id: pending.id } : { code: pending.code },
      );
      setRevoked((shown) => ({ ...shown, [receipt.id]: receipt.revoked_at }));
      if ("code" in pending) setPasted("");
      else setFocusList((n) => n + 1);
      setPending(null);
      setNotice(activeIntl().formatMessage(messages.revokedNotice));
    } catch (reason) {
      // The outcome may be unknown after a timeout; Refresh shows what the relay holds.
      setRevokeError(revokeMessage(reason) ?? "");
    } finally {
      setRevoking(false);
    }
  }

  const shown = list?.invites.map((invite) =>
    revoked[invite.id] === undefined
      ? invite
      : {
          ...invite,
          revoked_at: revoked[invite.id] ?? null,
          status: "revoked" as const,
        },
  );

  return (
    <div className="flex flex-col gap-6">
      <form
        className="flex flex-col gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (pastedCode && "code" in pastedCode)
            setPending({
              code: pastedCode.code,
              label: activeIntl().formatMessage(messages.thisLink),
            });
        }}
      >
        <label htmlFor="invite-revoke-link" className="text-body-sm">
          {activeIntl().formatMessage(messages.revokeLink)}
        </label>
        <div className="flex gap-2">
          <div className="min-w-0 flex-1">
            <InputGroup>
              <Input
                id="invite-revoke-link"
                aria-invalid={pastedError ? true : undefined}
                aria-describedby={
                  pastedError ? "invite-revoke-link-error" : undefined
                }
                placeholder={activeIntl().formatMessage(messages.paste)}
                value={pasted}
                onChange={(event) => setPasted(event.currentTarget.value)}
                autoComplete="off"
                spellCheck={false}
                disabled={revoking}
              />
            </InputGroup>
            {pastedError && (
              <p
                id="invite-revoke-link-error"
                role="alert"
                className="mt-2 mb-0 text-body-sm"
              >
                {pastedError}
              </p>
            )}
          </div>
          <Button
            type="submit"
            variant="destructive"
            disabled={
              locked || revoking || !pastedCode || !("code" in pastedCode)
            }
          >
            {activeIntl().formatMessage(messages.revoke)}
          </Button>
        </div>
      </form>
      <div>
        <div className="flex items-center justify-between gap-3 pb-2">
          <h3 className="m-0 text-caption text-subtle">
            {activeIntl().formatMessage(messages.inviteLinks)}
          </h3>
          <Button
            size="sm"
            variant="subtle"
            loading={loading}
            disabled={loading}
            onClick={() => void load()}
          >
            {error
              ? activeIntl().formatMessage(messages.retry)
              : activeIntl().formatMessage(messages.refresh)}
          </Button>
        </div>
        {shown === undefined ? (
          !error && (
            <p role="status">{activeIntl().formatMessage(messages.loading)}</p>
          )
        ) : shown.length === 0 ? (
          <p role="status" className="text-body-sm text-muted">
            {activeIntl().formatMessage(messages.none)}
          </p>
        ) : (
          <ul
            ref={listRef}
            tabIndex={-1}
            className={styles.members}
            aria-label={activeIntl().formatMessage(messages.inviteLinks)}
          >
            {shown.map((invite) => {
              // Creation time and a short id tell one creator's links apart.
              const label = activeIntl().formatMessage(messages.linkLabel, {
                id: invite.id.slice(0, 8),
                name: name(invite.created_by),
                date: created(invite.created_at),
              });
              return (
                <li key={invite.id} className={styles.member}>
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-body-sm">{label}</p>
                    <p className="m-0 truncate text-caption text-subtle">
                      {activeIntl().formatMessage(STATUS[invite.status])} ·{" "}
                      {uses(invite)} · {inviteExpiry(invite.expires_at)}
                    </p>
                  </div>
                  {invite.status !== "revoked" && (
                    <Button
                      size="sm"
                      variant="subtle"
                      aria-label={activeIntl().formatMessage(
                        messages.revokeAria,
                        { label },
                      )}
                      disabled={locked || revoking}
                      onClick={() => setPending({ id: invite.id, label })}
                    >
                      {activeIntl().formatMessage(messages.revoke)}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {list?.next && (
          <div className="mt-2">
            <Button
              size="sm"
              loading={loading}
              disabled={loading}
              onClick={() => void load(list.next ?? undefined)}
            >
              {activeIntl().formatMessage(messages.showMore)}
            </Button>
          </div>
        )}
      </div>
      <div className="flex flex-col gap-2 empty:hidden">
        {error && (
          <p role="alert" className="m-0 text-body-sm">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="m-0 text-body-sm">
            {notice}
          </p>
        )}
      </div>
      {pending && visible && (
        <AlertDialog
          title={activeIntl().formatMessage(messages.revokeTitle, {
            label: pending.label,
          })}
          description={activeIntl().formatMessage(messages.revokeBody)}
          pending={revoking}
          onClose={close}
          actions={
            <>
              <Button disabled={revoking} onClick={close}>
                {activeIntl().formatMessage(messages.cancel)}
              </Button>
              <Button
                variant="destructive"
                loading={revoking}
                // Loading alone blocks a second submit and keeps focus here for Retry.
                disabled={locked}
                onClick={() => void revoke()}
              >
                {revokeError
                  ? activeIntl().formatMessage(messages.retry)
                  : activeIntl().formatMessage(messages.revoke)}
              </Button>
            </>
          }
        >
          {revokeError && (
            <p role="alert" className="m-0 text-body-sm">
              {revokeError}
            </p>
          )}
        </AlertDialog>
      )}
    </div>
  );
}
