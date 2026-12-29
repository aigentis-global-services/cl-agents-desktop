import { npubEncode } from "nostr-tools/nip19";
import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import type { AdminClient } from "./client";
import { count, date, spendMoney } from "./format";
import { commonText } from "./common-text";
import { ErrorLine, Meter } from "./parts";
import type { PersonSpend, Tokens } from "./schema";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const localText = plain(
  defineMessages({
    title: { id: "admin.localAgents.title", defaultMessage: "Local agents" },
    description: {
      id: "admin.localAgents.description",
      defaultMessage:
        "Agents that run on people’s own computers use their personal key to the AI gateway. Each person has a monthly budget. Which agent a call came from is reported by the person’s computer, so it is a guide, not proof.",
    },
    nobody: {
      id: "admin.localAgents.nobody",
      defaultMessage: "Nobody has used a local agent this month.",
    },
    truncated: {
      id: "admin.localAgents.truncated",
      defaultMessage: "Only the highest-spending people are listed.",
    },
    accessRevoked: {
      id: "admin.localAgents.accessRevoked",
      defaultMessage: "Gateway access revoked",
    },
    accessOn: {
      id: "admin.localAgents.accessOn",
      defaultMessage: "Gateway access on",
    },
    keyExpires: {
      id: "admin.localAgents.keyExpires",
      defaultMessage: "Key expires {date}",
    },
    noKey: { id: "admin.localAgents.noKey", defaultMessage: "No active key" },
    restoreAria: {
      id: "admin.localAgents.restoreAria",
      defaultMessage: "Restore gateway access for {name}",
    },
    revokeAria: {
      id: "admin.localAgents.revokeAria",
      defaultMessage: "Revoke gateway access for {name}",
    },
    ofBudget: {
      id: "admin.localAgents.ofBudget",
      defaultMessage: "of {budget} a month",
    },
    spendAgainstBudget: {
      id: "admin.localAgents.spendAgainstBudget",
      defaultMessage: "{name} spend against their budget",
    },
    untagged: {
      id: "admin.localAgents.untagged",
      defaultMessage: "Calls without an agent tag: {amount}.",
    },
    revokeTitle: {
      id: "admin.localAgents.revokeTitle",
      defaultMessage: "Revoke gateway access for {name}?",
    },
    revokeDescription: {
      id: "admin.localAgents.revokeDescription",
      defaultMessage:
        "Their key to the AI gateway is deleted now, so their local agents stop at their next model call, and no new key is issued until you restore access. Their agents and what they spent stay as they are.",
    },
  }),
);

const tokensText = (tokens: Tokens) =>
  activeIntl().formatMessage(commonText.tokensInOut, {
    input: count(tokens.input),
    output: count(tokens.output),
  });

/** A local agent's key, shortened: the full one is its tooltip. */
function shortKey(pubkey: string) {
  try {
    const npub = npubEncode(pubkey);
    return { text: `${npub.slice(0, 12)}…${npub.slice(-6)}`, full: npub };
  } catch {
    return { text: `${pubkey.slice(0, 8)}…${pubkey.slice(-6)}`, full: pubkey };
  }
}

/**
 * Agents running on people's own computers through their personal key to the
 * AI gateway: what each person and each of their agents spent, and the
 * control to revoke or restore a person's key.
 */
export function LocalAgents({
  client,
  orgId,
  people,
  truncated,
  ownerName,
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  people: readonly PersonSpend[];
  truncated: boolean;
  ownerName(subject: string): string;
  onChanged(): void;
}) {
  const intl = activeIntl();
  const [revoking, setRevoking] = useState<PersonSpend>();
  return (
    <section
      aria-label={intl.formatMessage(localText.title)}
      className="grid gap-2"
    >
      <InlineHeader title={intl.formatMessage(localText.title)} level={3} />
      <p className="m-0 text-caption text-subtle">
        {intl.formatMessage(localText.description)}
      </p>
      {people.length === 0 ? (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(localText.nobody)}
        </p>
      ) : (
        <ul className="m-0 grid list-none gap-3 p-0">
          {people.map((person) => (
            <PersonRow
              key={person.subject}
              client={client}
              orgId={orgId}
              person={person}
              name={ownerName(person.subject)}
              onRevoke={() => setRevoking(person)}
              onChanged={onChanged}
            />
          ))}
        </ul>
      )}
      {truncated && (
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(localText.truncated)}
        </p>
      )}
      {revoking && (
        <ConfirmRevoke
          client={client}
          orgId={orgId}
          person={revoking}
          name={ownerName(revoking.subject)}
          onClose={() => setRevoking(undefined)}
          onDone={() => {
            setRevoking(undefined);
            onChanged();
          }}
        />
      )}
    </section>
  );
}

function PersonRow({
  client,
  orgId,
  person,
  name,
  onRevoke,
  onChanged,
}: {
  client: AdminClient;
  orgId: string;
  person: PersonSpend;
  name: string;
  onRevoke(): void;
  onChanged(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  const revoked = person.gatewayAccess === "revoked";
  return (
    <li className="grid gap-2 rounded-lg border border-default p-3">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="m-0 break-words text-label-sm">{name}</p>
          <p className="m-0 mt-1 flex flex-wrap items-center gap-2 text-caption text-subtle">
            <Badge tone={revoked ? "neutral" : "success"}>
              {revoked
                ? intl.formatMessage(localText.accessRevoked)
                : intl.formatMessage(localText.accessOn)}
            </Badge>
            <span>
              {person.keyExpiresAt
                ? intl.formatMessage(localText.keyExpires, {
                    date: date(person.keyExpiresAt),
                  })
                : intl.formatMessage(localText.noKey)}
            </span>
          </p>
        </div>
        {revoked ? (
          <Button
            size="sm"
            loading={pending}
            aria-label={intl.formatMessage(localText.restoreAria, {
              name: shortName(name),
            })}
            onClick={() =>
              void run(async (signal) => {
                await client.setGatewayAccess(
                  orgId,
                  person.subject,
                  true,
                  signal,
                );
              }).then((done) => done && onChanged())
            }
          >
            {intl.formatMessage(commonText.restoreAccess)}
          </Button>
        ) : (
          <Button
            size="sm"
            variant="destructive"
            aria-label={intl.formatMessage(localText.revokeAria, {
              name: shortName(name),
            })}
            onClick={onRevoke}
          >
            {intl.formatMessage(commonText.revokeAccess)}
          </Button>
        )}
      </div>
      {error !== undefined && <ErrorLine error={error} />}
      <div className="grid gap-1">
        <span className="text-body-sm">
          {spendMoney(person.spendUsd)}
          {person.budgetUsd !== null && (
            <span className="text-subtle">
              {" "}
              {intl.formatMessage(localText.ofBudget, {
                budget: spendMoney(person.budgetUsd),
              })}
            </span>
          )}
          <span className="text-subtle"> · {tokensText(person.tokens)}</span>
        </span>
        {person.budgetUsd !== null && person.budgetUsd > 0 && (
          <Meter
            label={intl.formatMessage(localText.spendAgainstBudget, {
              name,
            })}
            value={person.spendUsd}
            max={person.budgetUsd}
          />
        )}
      </div>
      {person.localAgents.length > 0 && (
        <ul className="m-0 grid list-none gap-1 p-0 text-body-sm">
          {person.localAgents.map((agent) => {
            const key = shortKey(agent.agentPubkey);
            return (
              <li
                key={agent.agentPubkey}
                className="flex flex-wrap justify-between gap-2"
              >
                <span title={key.full} className="break-all font-mono">
                  {key.text}
                </span>
                <span>
                  {spendMoney(agent.spendUsd)}
                  <span className="text-subtle">
                    {" "}
                    · {tokensText(agent.tokens)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {person.untaggedUsd > 0 && (
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(localText.untagged, {
            amount: spendMoney(person.untaggedUsd),
          })}
        </p>
      )}
    </li>
  );
}

/** A name short enough for a button's label: the part before the address. */
const shortName = (name: string) => name.replace(/ \(.*\)$/, "");

function ConfirmRevoke({
  client,
  orgId,
  person,
  name,
  onClose,
  onDone,
}: {
  client: AdminClient;
  orgId: string;
  person: PersonSpend;
  name: string;
  onClose(): void;
  onDone(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(localText.revokeTitle, {
        name: shortName(name),
      })}
      description={intl.formatMessage(localText.revokeDescription)}
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(commonText.cancel)}
          </Button>
          <Button
            variant="destructive"
            loading={pending}
            onClick={() =>
              void run(async (signal) => {
                await client.setGatewayAccess(
                  orgId,
                  person.subject,
                  false,
                  signal,
                );
              }).then((done) => done && onDone())
            }
          >
            {intl.formatMessage(commonText.revokeAccess)}
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
