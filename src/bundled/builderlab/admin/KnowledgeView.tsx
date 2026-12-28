import { useState } from "react";
import { activeIntl } from "../../../i18n/intl";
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
import { knowledgeText } from "./knowledge-text";
import { ErrorLine, LoadFailure } from "./parts";
import type { Knowledge } from "./schema";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

type Dialogs =
  | { kind: "register" }
  | { kind: "edit"; knowledge: Knowledge; notice?: string }
  | { kind: "remove"; knowledge: Knowledge };

const GRANT_NOTE =
  "aiGentis grants a base to your organization before you can register it, and the documents are loaded in AWS, not here. To get a base, ask aiGentis to grant it.";

/** Knowledge bases: register a granted base in one community, edit, remove,
 * and give a paused base its community. */
export function KnowledgeView({
  client,
  orgId,
  community,
  communities,
  readOnly = false,
}: {
  client: AdminClient;
  orgId: string;
  /** Show only the bases this community owns. */
  community?: AdminCommunity | undefined;
  /** The communities a base may be put in; none where Builderlab does not
   * name them. */
  communities?: readonly AdminCommunity[] | undefined;
  /** Registering, editing and removing bases is an organization
   * administrator's: a community administrator only reads the list. */
  readOnly?: boolean;
}) {
  const bases = useLoad(
    (signal) =>
      client.listKnowledge(orgId, signal, { communityId: community?.id }),
    `${orgId}|${community?.id ?? ""}`,
  );
  const intl = activeIntl();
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
  const { available } = bases.state.value;
  const { knowledge } = bases.state.value;
  const known = communities ?? [];
  const canChange = !readOnly && known.length > 0;
  const nameOf = (id: string) =>
    known.find((c) => c.id === id)?.name ?? "A removed community";
  const storeText = (base: Knowledge) =>
    base.vectorStore.state === "registered"
      ? intl.formatMessage(knowledgeText.storeRegistered)
      : base.vectorStore.state === "pending"
        ? intl.formatMessage(knowledgeText.storePending)
        : base.vectorStore.state === "failed"
          ? intl.formatMessage(knowledgeText.storeFailed)
          : undefined;
  const close = () => setDialog(undefined);
  return (
    <div className="grid gap-4">
      <InlineHeader
        title="Knowledge"
        subtitle={
          community
            ? intl.formatMessage(knowledgeText.subtitleCommunity, {
                name: community.name,
              })
            : intl.formatMessage(knowledgeText.subtitleAll)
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
      {!readOnly && !canChange && (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(knowledgeText.noCommunitySource)}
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
                : intl.formatMessage(knowledgeText.emptyRegister)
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
                  detail={[
                    base.description,
                    intl.formatMessage(knowledgeText.rowCommunity, {
                      name: nameOf(base.communityId),
                    }),
                    base.paused
                      ? intl.formatMessage(knowledgeText.rowPaused)
                      : storeText(base),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  actions={
                    readOnly ? undefined : (
                      <>
                        {base.paused && (
                          <Button
                            size="sm"
                            variant="prominent"
                            aria-label={intl.formatMessage(
                              knowledgeText.pickActionFor,
                              { name: base.name },
                            )}
                            disabled={!canChange}
                            onClick={() =>
                              setDialog({ kind: "edit", knowledge: base })
                            }
                          >
                            {intl.formatMessage(knowledgeText.pickAction)}
                          </Button>
                        )}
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
          communities={known}
          defaultCommunityId={community?.id}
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
      description={activeIntl().formatMessage(knowledgeText.removeDescription)}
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
