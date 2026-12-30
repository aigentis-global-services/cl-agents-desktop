import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { PlugIcon, PlusIcon } from "../../../shared/design-system/icons";
import { ManagementRow } from "../ManagementRow";
import type { AdminClient } from "./client";
import { ConnectionDetails } from "./ConnectionDetails";
import { ConnectionForm } from "./ConnectionForm";
import { connectionStatusLabel, kindLabel, verificationText } from "./format";
import { commonText } from "./common-text";
import { ErrorLine, LoadFailure } from "./parts";
import type { Connection } from "./schema";
import { usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";

const connectionsText = plain(
  defineMessages({
    title: {
      id: "admin.connections.title",
      defaultMessage: "Model connections",
    },
    subtitle: {
      id: "admin.connections.subtitle",
      defaultMessage:
        "How communities reach their models: aiGentis Bedrock, your own Bedrock, an Anthropic key or an OpenAI-compatible endpoint.",
    },
    newConnection: {
      id: "admin.connections.newConnection",
      defaultMessage: "New connection",
    },
    loading: {
      id: "admin.connections.loading",
      defaultMessage: "Loading connections",
    },
    loadWhat: {
      id: "admin.connections.loadWhat",
      defaultMessage: "connections",
    },
    emptyTitle: {
      id: "admin.connections.emptyTitle",
      defaultMessage: "No model connections",
    },
    emptyDescription: {
      id: "admin.connections.emptyDescription",
      defaultMessage: "Create a connection so communities can use models.",
    },
    statusWithCheck: {
      id: "admin.connections.statusWithCheck",
      defaultMessage: "{status}. {check}",
    },
    verifyAria: {
      id: "admin.connections.verifyAria",
      defaultMessage: "Verify {name}",
    },
    verify: { id: "admin.connections.verify", defaultMessage: "Verify" },
    editAria: {
      id: "admin.connections.editAria",
      defaultMessage: "Edit {name}",
    },
    deleteAria: {
      id: "admin.connections.deleteAria",
      defaultMessage: "Delete {name}",
    },
    deleteTitle: {
      id: "admin.connections.deleteTitle",
      defaultMessage: "Delete {name}?",
    },
    deleteDescription: {
      id: "admin.connections.deleteDescription",
      defaultMessage:
        "Its models and any stored key are removed. A connection that a community uses can’t be deleted.",
    },
    deleteConfirm: {
      id: "admin.connections.deleteConfirm",
      defaultMessage: "Delete connection",
    },
  }),
);

type Dialogs =
  | { kind: "create" }
  | { kind: "details"; connection: Connection }
  | { kind: "edit"; connection: Connection; notice?: string }
  | { kind: "delete"; connection: Connection };

/** Model connections: list, create, edit, verify and delete. */
export function ConnectionsView({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const intl = activeIntl();
  const list = usePagedList(
    (cursor, signal) => client.listConnections(orgId, { cursor }, signal),
    orgId,
  );
  const [dialog, setDialog] = useState<Dialogs>();
  const [failure, setFailure] = useState<unknown>();
  const [verifying, setVerifying] = useState<string>();
  const verify = async (connection: Connection) => {
    setVerifying(connection.connectionId);
    setFailure(undefined);
    try {
      await client.verifyConnection(
        orgId,
        connection.connectionId,
        new AbortController().signal,
      );
      list.reload();
    } catch (error) {
      setFailure(error);
    } finally {
      setVerifying(undefined);
    }
  };
  const hasAigentis = list.items.some((c) => c.kind === "aigentis_bedrock");
  return (
    <div className="grid gap-4">
      <InlineHeader
        title={intl.formatMessage(connectionsText.title)}
        subtitle={intl.formatMessage(connectionsText.subtitle)}
        actions={
          <Button
            variant="prominent"
            onClick={() => setDialog({ kind: "create" })}
          >
            <PlusIcon size={16} aria-hidden="true" />{" "}
            {intl.formatMessage(connectionsText.newConnection)}
          </Button>
        }
      />
      {failure !== undefined && <ErrorLine error={failure} />}
      {list.state.kind === "loading" ? (
        <LoadingRegion
          pending
          label={intl.formatMessage(connectionsText.loading)}
        >
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what={intl.formatMessage(connectionsText.loadWhat)}
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<PlugIcon size={24} aria-hidden="true" />}
          title={intl.formatMessage(connectionsText.emptyTitle)}
          description={intl.formatMessage(connectionsText.emptyDescription)}
        />
      ) : (
        <ul className="m-0 grid list-none gap-2 p-0">
          {list.items.map((connection) => (
            <li key={connection.connectionId}>
              <ManagementRow
                icon={<PlugIcon size={20} />}
                title={connection.name}
                detail={[
                  kindLabel(connection.kind),
                  intl.formatMessage(commonText.countModels, {
                    count: connection.models.length,
                  }),
                  intl.formatMessage(commonText.countCommunities, {
                    count: connection.workspaceCount,
                  }),
                ].join(" · ")}
                status={
                  connection.lastVerification
                    ? intl.formatMessage(connectionsText.statusWithCheck, {
                        status: connectionStatusLabel(connection.status),
                        check: verificationText(connection.lastVerification),
                      })
                    : connectionStatusLabel(connection.status)
                }
                onOpen={() => setDialog({ kind: "details", connection })}
                actions={
                  <>
                    <Button
                      size="sm"
                      aria-label={intl.formatMessage(
                        connectionsText.verifyAria,
                        {
                          name: connection.name,
                        },
                      )}
                      loading={verifying === connection.connectionId}
                      onClick={() => void verify(connection)}
                    >
                      {intl.formatMessage(connectionsText.verify)}
                    </Button>
                    {connection.kind !== "aigentis_bedrock" &&
                      connection.kind !== "unknown" && (
                        <Button
                          size="sm"
                          aria-label={intl.formatMessage(
                            connectionsText.editAria,
                            { name: connection.name },
                          )}
                          onClick={() =>
                            setDialog({ kind: "edit", connection })
                          }
                        >
                          {intl.formatMessage(commonText.edit)}
                        </Button>
                      )}
                    <Button
                      size="sm"
                      variant="destructive"
                      aria-label={intl.formatMessage(
                        connectionsText.deleteAria,
                        {
                          name: connection.name,
                        },
                      )}
                      onClick={() => setDialog({ kind: "delete", connection })}
                    >
                      {intl.formatMessage(commonText.delete)}
                    </Button>
                  </>
                }
              />
            </li>
          ))}
        </ul>
      )}
      {list.hasMore && (
        <div>
          <Button
            loading={list.loadingMore}
            onClick={() => void list.loadMore()}
          >
            {intl.formatMessage(commonText.showMore)}
          </Button>
        </div>
      )}
      {list.moreError !== undefined && <ErrorLine error={list.moreError} />}
      {dialog?.kind === "details" && (
        <ConnectionDetails
          connection={dialog.connection}
          onClose={() => setDialog(undefined)}
        />
      )}
      {(dialog?.kind === "create" || dialog?.kind === "edit") && (
        <ConnectionForm
          key={
            dialog.kind === "edit"
              ? `${dialog.connection.connectionId}:${dialog.connection.revision}`
              : "create"
          }
          client={client}
          orgId={orgId}
          connection={dialog.kind === "edit" ? dialog.connection : undefined}
          notice={dialog.kind === "edit" ? dialog.notice : undefined}
          offerAigentis={!hasAigentis}
          onClose={() => setDialog(undefined)}
          onSaved={(saved) => {
            list.reload();
            // A Bedrock connection needs the IDs for the customer's role next.
            setDialog(
              dialog.kind === "create" && saved.kind === "customer_bedrock"
                ? { kind: "details", connection: saved }
                : undefined,
            );
          }}
          onLatest={(latest) => {
            list.reload();
            setDialog({
              kind: "edit",
              connection: latest,
              notice: intl.formatMessage(commonText.latestNotice),
            });
          }}
        />
      )}
      {dialog?.kind === "delete" && (
        <DeleteConnection
          client={client}
          orgId={orgId}
          connection={dialog.connection}
          onClose={() => setDialog(undefined)}
          onDeleted={() => {
            setDialog(undefined);
            list.reload();
          }}
        />
      )}
    </div>
  );
}

function DeleteConnection({
  client,
  orgId,
  connection,
  onClose,
  onDeleted,
}: {
  client: AdminClient;
  orgId: string;
  connection: Connection;
  onClose(): void;
  onDeleted(): void;
}) {
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(connectionsText.deleteTitle, {
        name: connection.name,
      })}
      description={intl.formatMessage(connectionsText.deleteDescription)}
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
                await client.deleteConnection(
                  orgId,
                  connection.connectionId,
                  signal,
                );
              }).then((done) => done && onDeleted())
            }
          >
            {intl.formatMessage(connectionsText.deleteConfirm)}
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
