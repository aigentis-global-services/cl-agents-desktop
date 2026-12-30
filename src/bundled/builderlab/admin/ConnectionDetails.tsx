import { Badge } from "../../../shared/design-system/ui/Badge";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import {
  connectionStatusLabel,
  date,
  effortLabel,
  kindLabel,
  verificationText,
} from "./format";
import { commonText } from "./common-text";
import { CopyValue, Facts } from "./parts";
import type { Connection } from "./schema";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const detailsText = plain(
  defineMessages({
    lastCheck: {
      id: "admin.connectionDetails.lastCheck",
      defaultMessage: "Last check",
    },
    endpoint: {
      id: "admin.connectionDetails.endpoint",
      defaultMessage: "Endpoint",
    },
    storedUpdated: {
      id: "admin.connectionDetails.storedUpdated",
      defaultMessage: "Stored, updated {date}",
    },
    stored: { id: "admin.connectionDetails.stored", defaultMessage: "Stored" },
    notStored: {
      id: "admin.connectionDetails.notStored",
      defaultMessage: "Not stored",
    },
    usedBy: { id: "admin.connectionDetails.usedBy", defaultMessage: "Used by" },
    trustPolicy: {
      id: "admin.connectionDetails.trustPolicy",
      defaultMessage: "Trust policy",
    },
    setUpRole: {
      id: "admin.connectionDetails.setUpRole",
      defaultMessage: "Set up your AWS role",
    },
    roleInstructions: {
      id: "admin.connectionDetails.roleInstructions",
      defaultMessage:
        "In your AWS account, let the principal below assume the role, and require the external ID. Colmenis uses them to reach your models.",
    },
    externalId: {
      id: "admin.connectionDetails.externalId",
      defaultMessage: "External ID",
    },
    trustedPrincipal: {
      id: "admin.connectionDetails.trustedPrincipal",
      defaultMessage: "Trusted principal",
    },
    noModels: {
      id: "admin.connectionDetails.noModels",
      defaultMessage: "No models.",
    },
    noEfforts: {
      id: "admin.connectionDetails.noEfforts",
      defaultMessage: "No efforts",
    },
    fast: { id: "admin.connectionDetails.fast", defaultMessage: "Fast" },
  }),
);

/** The trust policy a customer attaches to the role Colmenis assumes. */
export function trustPolicy(principalArn: string, externalId: string): string {
  return JSON.stringify(
    {
      Version: "2012-10-17",
      Statement: [
        {
          Effect: "Allow",
          Principal: { AWS: principalArn },
          Action: "sts:AssumeRole",
          Condition: { StringEquals: { "sts:ExternalId": externalId } },
        },
      ],
    },
    null,
    2,
  );
}

/** One connection, read-only. Secrets are never shown, only whether one is stored. */
export function ConnectionDetails({
  connection,
  onClose,
}: {
  connection: Connection;
  onClose(): void;
}) {
  const intl = activeIntl();
  const { settings } = connection;
  const bedrock = connection.kind === "customer_bedrock";
  const facts = [
    {
      label: intl.formatMessage(commonText.type),
      value: kindLabel(connection.kind),
    },
    {
      label: intl.formatMessage(commonText.status),
      value: <Badge>{connectionStatusLabel(connection.status)}</Badge>,
    },
    {
      label: intl.formatMessage(detailsText.lastCheck),
      value: verificationText(connection.lastVerification),
    },
    ...(settings.roleArn
      ? [
          {
            label: intl.formatMessage(commonText.roleArn),
            value: settings.roleArn,
          },
        ]
      : []),
    ...(settings.region
      ? [
          {
            label: intl.formatMessage(commonText.awsRegion),
            value: settings.region,
          },
        ]
      : []),
    ...(settings.baseUrl
      ? [
          {
            label: intl.formatMessage(detailsText.endpoint),
            value: settings.baseUrl,
          },
        ]
      : []),
    ...(connection.kind === "customer_anthropic" ||
    connection.kind === "customer_openai_compatible"
      ? [
          {
            label: intl.formatMessage(commonText.apiKey),
            value: connection.hasSecret
              ? connection.secretUpdatedAt
                ? intl.formatMessage(detailsText.storedUpdated, {
                    date: date(connection.secretUpdatedAt),
                  })
                : intl.formatMessage(detailsText.stored)
              : intl.formatMessage(detailsText.notStored),
          },
        ]
      : []),
    {
      label: intl.formatMessage(detailsText.usedBy),
      value: intl.formatMessage(commonText.countCommunities, {
        count: connection.workspaceCount,
      }),
    },
  ];
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      size="wide"
      title={connection.name}
      actions={
        <Button onClick={onClose}>
          {intl.formatMessage(commonText.close)}
        </Button>
      }
    >
      <div className="grid gap-5">
        <Facts items={facts} />
        {bedrock && settings.externalId && settings.trustedPrincipalArn && (
          <section
            aria-label={intl.formatMessage(detailsText.trustPolicy)}
            className="grid gap-3"
          >
            <InlineHeader
              level={4}
              title={intl.formatMessage(detailsText.setUpRole)}
            />
            <p className="m-0 text-body-sm">
              {intl.formatMessage(detailsText.roleInstructions)}
            </p>
            <CopyValue
              label={intl.formatMessage(detailsText.externalId)}
              value={settings.externalId}
            />
            <CopyValue
              label={intl.formatMessage(detailsText.trustedPrincipal)}
              value={settings.trustedPrincipalArn}
            />
            <CopyValue
              label={intl.formatMessage(detailsText.trustPolicy)}
              multiline
              value={trustPolicy(
                settings.trustedPrincipalArn,
                settings.externalId,
              )}
            />
          </section>
        )}
        <section
          aria-label={intl.formatMessage(commonText.models)}
          className="grid gap-2"
        >
          <InlineHeader
            level={4}
            title={intl.formatMessage(commonText.models)}
          />
          {connection.models.length === 0 ? (
            <p className="m-0 text-body-sm text-subtle">
              {intl.formatMessage(detailsText.noModels)}
            </p>
          ) : (
            <ul className="m-0 grid list-none gap-1 p-0 text-body-sm">
              {connection.models.map((model) => (
                <li key={model.modelId}>
                  {model.displayName}
                  <span className="text-subtle">
                    {" "}
                    ·{" "}
                    {model.reasoningEfforts.map(effortLabel).join(", ") ||
                      intl.formatMessage(detailsText.noEfforts)}
                    {model.fast
                      ? ` · ${intl.formatMessage(detailsText.fast)}`
                      : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </Dialog>
  );
}
