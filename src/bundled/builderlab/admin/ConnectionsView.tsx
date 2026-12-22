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
import { ErrorLine, LoadFailure } from "./parts";
import type { Connection } from "./schema";
import { usePagedList } from "./use-load";
import { useSubmit } from "./use-submit";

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
        title="Model connections"
        subtitle="How communities reach their models: aiGentis Bedrock, your own Bedrock, an Anthropic key or an OpenAI-compatible endpoint."
        actions={
          <Button
            variant="prominent"
            onClick={() => setDialog({ kind: "create" })}
          >
            <PlusIcon size={16} aria-hidden="true" /> New connection
          </Button>
        }
      />
      {failure !== undefined && <ErrorLine error={failure} />}
      {list.state.kind === "loading" ? (
        <LoadingRegion pending label="Loading connections">
          <div className="min-h-24" />
        </LoadingRegion>
      ) : list.state.kind === "failed" ? (
        <LoadFailure
          error={list.state.error}
          onRetry={list.reload}
          what="connections"
        />
      ) : list.items.length === 0 ? (
        <EmptyState
          icon={<PlugIcon size={24} aria-hidden="true" />}
          title="No model connections"
          description="Create a connection so communities can use models."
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
                  `${connection.models.length} ${connection.models.length === 1 ? "model" : "models"}`,
                  `${connection.workspaceCount} ${connection.workspaceCount === 1 ? "community" : "communities"}`,
                ].join(" · ")}
                status={
                  connection.lastVerification
                    ? `${connectionStatusLabel(connection.status)}. ${verificationText(connection.lastVerification)}`
                    : connectionStatusLabel(connection.status)
                }
                onOpen={() => setDialog({ kind: "details", connection })}
                actions={
                  <>
                    <Button
                      size="sm"
                      aria-label={`Verify ${connection.name}`}
                      loading={verifying === connection.connectionId}
                      onClick={() => void verify(connection)}
                    >
                      Verify
                    </Button>
                    {connection.kind !== "aigentis_bedrock" &&
                      connection.kind !== "unknown" && (
                        <Button
                          size="sm"
                          aria-label={`Edit ${connection.name}`}
                          onClick={() =>
                            setDialog({ kind: "edit", connection })
                          }
                        >
                          Edit
                        </Button>
                      )}
                    <Button
                      size="sm"
                      variant="destructive"
                      aria-label={`Delete ${connection.name}`}
                      onClick={() => setDialog({ kind: "delete", connection })}
                    >
                      Delete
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
            Show more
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
              notice:
                "This is the latest version. Your earlier changes weren’t saved; make them again if you still want them.",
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
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={`Delete ${connection.name}?`}
      description="Its models and any stored key are removed. A connection that a community uses can’t be deleted."
      pending={pending}
      onClose={onClose}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            Cancel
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
            Delete connection
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
