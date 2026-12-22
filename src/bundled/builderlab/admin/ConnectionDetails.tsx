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
import { CopyValue, Facts } from "./parts";
import type { Connection } from "./schema";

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
  const { settings } = connection;
  const bedrock = connection.kind === "customer_bedrock";
  const facts = [
    { label: "Type", value: kindLabel(connection.kind) },
    {
      label: "Status",
      value: <Badge>{connectionStatusLabel(connection.status)}</Badge>,
    },
    {
      label: "Last check",
      value: verificationText(connection.lastVerification),
    },
    ...(settings.roleArn
      ? [{ label: "Role ARN", value: settings.roleArn }]
      : []),
    ...(settings.region
      ? [{ label: "AWS region", value: settings.region }]
      : []),
    ...(settings.baseUrl
      ? [{ label: "Endpoint", value: settings.baseUrl }]
      : []),
    ...(connection.kind === "customer_anthropic" ||
    connection.kind === "customer_openai_compatible"
      ? [
          {
            label: "API key",
            value: connection.hasSecret
              ? `Stored${
                  connection.secretUpdatedAt
                    ? `, updated ${date(connection.secretUpdatedAt)}`
                    : ""
                }`
              : "Not stored",
          },
        ]
      : []),
    {
      label: "Used by",
      value: `${connection.workspaceCount} ${connection.workspaceCount === 1 ? "community" : "communities"}`,
    },
  ];
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      size="wide"
      title={connection.name}
      actions={<Button onClick={onClose}>Close</Button>}
    >
      <div className="grid gap-5">
        <Facts items={facts} />
        {bedrock && settings.externalId && settings.trustedPrincipalArn && (
          <section aria-label="Trust policy" className="grid gap-3">
            <InlineHeader level={4} title="Set up your AWS role" />
            <p className="m-0 text-body-sm">
              In your AWS account, let the principal below assume the role, and
              require the external ID. Colmenis uses them to reach your models.
            </p>
            <CopyValue label="External ID" value={settings.externalId} />
            <CopyValue
              label="Trusted principal"
              value={settings.trustedPrincipalArn}
            />
            <CopyValue
              label="Trust policy"
              multiline
              value={trustPolicy(
                settings.trustedPrincipalArn,
                settings.externalId,
              )}
            />
          </section>
        )}
        <section aria-label="Models" className="grid gap-2">
          <InlineHeader level={4} title="Models" />
          {connection.models.length === 0 ? (
            <p className="m-0 text-body-sm text-subtle">No models.</p>
          ) : (
            <ul className="m-0 grid list-none gap-1 p-0 text-body-sm">
              {connection.models.map((model) => (
                <li key={model.modelId}>
                  {model.displayName}
                  <span className="text-subtle">
                    {" "}
                    ·{" "}
                    {model.reasoningEfforts.map(effortLabel).join(", ") ||
                      "No efforts"}
                    {model.fast ? " · Fast" : ""}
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
