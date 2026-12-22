import { useState } from "react";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import { BookIcon, PlusIcon } from "../../../shared/design-system/icons";
import { ManagementRow } from "../ManagementRow";
import type { AdminClient } from "./client";
import type { AdminCommunity } from "./communities";
import { KnowledgeForm } from "./KnowledgeForm";
import { ErrorLine, LoadFailure } from "./parts";
import type { Knowledge, Workspace } from "./schema";
import { useCommunityShares } from "./use-community-shares";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

type Dialogs =
  | { kind: "register" }
  | { kind: "edit"; knowledge: Knowledge; notice?: string }
  | { kind: "remove"; knowledge: Knowledge };

const GRANT_NOTE =
  "aiGentis grants a base to your organization before you can register it, and the documents are loaded in AWS, not here. To get a base, ask aiGentis to grant it.";

/** Knowledge bases: register a granted base, choose its communities, edit, remove. */
export function KnowledgeView({
  client,
  orgId,
  community,
  readOnly = false,
}: {
  client: AdminClient;
  orgId: string;
  /** Show only the bases this community owns. */
  community?: AdminCommunity | undefined;
  /** Registering, editing and removing bases is an organization
   * administrator's: a community administrator only reads the list. */
  readOnly?: boolean;
}) {
  const bases = useLoad((signal) => client.listKnowledge(orgId, signal), orgId);
  const shares = useCommunityShares(client, orgId, community);
  // Names for the rows, and the choices of the form.
  const workspaces = useLoad<Workspace[]>(async (signal) => {
    const all: Workspace[] = [];
    if (readOnly) return all;
    let cursor: string | undefined;
    do {
      const page = await client.listWorkspaces(
        orgId,
        { cursor, limit: 100 },
        signal,
      );
      all.push(...page.items);
      cursor = page.nextCursor;
    } while (cursor);
    return all;
  }, orgId);
  const [dialog, setDialog] = useState<Dialogs>();

  if (bases.state.kind === "loading")
    return (
      <LoadingRegion pending label="Loading knowledge bases">
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (bases.state.kind === "failed")
    return (
      <LoadFailure
        error={bases.state.error}
        onRetry={bases.reload}
        what="knowledge bases"
      />
    );
  if (shares.kind === "loading")
    return (
      <LoadingRegion pending label="Loading knowledge bases">
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (shares.kind === "failed")
    return (
      <LoadFailure
        error={shares.error}
        onRetry={bases.reload}
        what="the community’s knowledge bases"
      />
    );
  const { available } = bases.state.value;
  const knowledge =
    shares.kind === "ready"
      ? bases.state.value.knowledge.filter((base) =>
          shares.knowledgeIds.has(base.knowledgeId),
        )
      : bases.state.value.knowledge;
  const known = workspaces.state.kind === "ready" ? workspaces.state.value : [];
  const canChange = !readOnly && workspaces.state.kind === "ready";
  const nameOf = (id: string) =>
    known.find((w) => w.workspaceId === id)?.name ?? "A removed community";
  const close = () => setDialog(undefined);
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Knowledge"
        subtitle={
          community
            ? `Documents that agents of ${community.name} can search and cite.`
            : "Documents that agents of chosen communities can search and cite."
        }
        actions={
          readOnly ? undefined : (
            <Button
              variant="prominent"
              disabled={available.length === 0 || !canChange}
              onClick={() => setDialog({ kind: "register" })}
            >
              <PlusIcon size={16} aria-hidden="true" /> Register a base
            </Button>
          )
        }
      />
      {readOnly && (
        <p className="m-0 text-body-sm text-subtle">
          An organization administrator registers and changes knowledge bases.
        </p>
      )}
      {!readOnly && workspaces.state.kind === "failed" && (
        <p className="m-0 text-body-sm text-subtle">
          Communities couldn’t be loaded, so bases can’t be registered or edited
          right now.
        </p>
      )}
      {knowledge.length === 0 ? (
        <EmptyState
          icon={<BookIcon size={24} aria-hidden="true" />}
          title="No knowledge bases yet"
          description={
            readOnly
              ? "No knowledge base is shared with this community yet."
              : available.length === 0
                ? GRANT_NOTE
                : "Register a base that aiGentis granted to your organization, and choose the communities whose agents may search it."
          }
        />
      ) : (
        <>
          <ul className="m-0 grid list-none gap-2 p-0">
            {knowledge.map((base) => (
              <li key={base.knowledgeId}>
                <ManagementRow
                  icon={<BookIcon size={20} />}
                  title={base.name}
                  detail={
                    readOnly
                      ? base.description
                      : [
                          base.description,
                          base.workspaceIds.length
                            ? `Communities: ${base.workspaceIds.map(nameOf).join(", ")}`
                            : "No community can search it yet",
                        ].join(" · ")
                  }
                  actions={
                    readOnly ? undefined : (
                      <>
                        <Button
                          size="sm"
                          aria-label={`Edit ${base.name}`}
                          disabled={!canChange}
                          onClick={() =>
                            setDialog({ kind: "edit", knowledge: base })
                          }
                        >
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="destructive"
                          aria-label={`Remove ${base.name}`}
                          onClick={() =>
                            setDialog({ kind: "remove", knowledge: base })
                          }
                        >
                          Remove
                        </Button>
                      </>
                    )
                  }
                />
              </li>
            ))}
          </ul>
          {!readOnly && available.length === 0 && (
            <p className="m-0 text-caption text-subtle">{GRANT_NOTE}</p>
          )}
        </>
      )}
      {(dialog?.kind === "register" || dialog?.kind === "edit") && (
        <KnowledgeForm
          key={
            dialog.kind === "edit"
              ? `${dialog.knowledge.knowledgeId}:${dialog.knowledge.revision}`
              : "register"
          }
          client={client}
          orgId={orgId}
          knowledge={dialog.kind === "edit" ? dialog.knowledge : undefined}
          notice={dialog.kind === "edit" ? dialog.notice : undefined}
          available={available}
          workspaces={known}
          onClose={close}
          onSaved={() => {
            close();
            bases.reload();
          }}
          onLatest={(latest) => {
            bases.reload();
            setDialog({
              kind: "edit",
              knowledge: latest,
              notice:
                "This is the latest version. Your earlier changes weren’t saved; make them again if you still want them.",
            });
          }}
          onGone={() => {
            close();
            bases.reload();
          }}
        />
      )}
      {dialog?.kind === "remove" && (
        <RemoveKnowledge
          client={client}
          orgId={orgId}
          knowledge={dialog.knowledge}
          onClose={close}
          onRemoved={() => {
            close();
            bases.reload();
          }}
        />
      )}
    </div>
  );
}

function RemoveKnowledge({
  client,
  orgId,
  knowledge,
  onClose,
  onRemoved,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  onClose(): void;
  onRemoved(): void;
}) {
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={`Remove ${knowledge.name}?`}
      description="Agents can no longer search it, and the agents of its communities restart, which interrupts what they are doing. The base is not deleted: it and its documents stay in AWS."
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
                await client.deleteKnowledge(
                  orgId,
                  knowledge.knowledgeId,
                  signal,
                );
              }).then((done) => done && onRemoved())
            }
          >
            Remove base
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
