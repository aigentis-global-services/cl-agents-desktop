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
import { OwnKnowledgeDetail } from "./OwnKnowledgeDetail";
import { OwnKnowledgeForm } from "./OwnKnowledgeForm";
import { ownKnowledgeText } from "./own-knowledge-text";
import { putObject, type ObjectUploader } from "./upload";
import { commonText } from "./common-text";
import { ErrorLine, LoadFailure } from "./parts";
import type { Knowledge } from "./schema";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

const viewText = plain(
  defineMessages({
    viewGrantNote: {
      id: "admin.knowledge.viewGrantNote",
      defaultMessage:
        "aiGentis grants a base to your organization before you can register it, and the documents are loaded in AWS, not here. To get a base, ask aiGentis to grant it.",
    },
    viewLoading: {
      id: "admin.knowledge.viewLoading",
      defaultMessage: "Loading knowledge bases",
    },
    viewLoadWhat: {
      id: "admin.knowledge.viewLoadWhat",
      defaultMessage: "knowledge bases",
    },
    viewRemovedCommunity: {
      id: "admin.knowledge.viewRemovedCommunity",
      defaultMessage: "A removed community",
    },
    viewTitle: { id: "admin.knowledge.viewTitle", defaultMessage: "Knowledge" },
    viewRegister: {
      id: "admin.knowledge.viewRegister",
      defaultMessage: "Register a base",
    },
    viewEmptyTitle: {
      id: "admin.knowledge.viewEmptyTitle",
      defaultMessage: "No knowledge bases yet",
    },
    viewEmptyShared: {
      id: "admin.knowledge.viewEmptyShared",
      defaultMessage: "No knowledge base is shared with this community yet.",
    },
    viewEditAria: {
      id: "admin.knowledge.viewEditAria",
      defaultMessage: "Edit {name}",
    },
    viewRemoveAria: {
      id: "admin.knowledge.viewRemoveAria",
      defaultMessage: "Remove {name}",
    },
    viewRemoveTitle: {
      id: "admin.knowledge.viewRemoveTitle",
      defaultMessage: "Remove {name}?",
    },
    viewRemoveConfirm: {
      id: "admin.knowledge.viewRemoveConfirm",
      defaultMessage: "Remove base",
    },
  }),
);

type Dialogs =
  | { kind: "register" }
  | { kind: "create" }
  | { kind: "edit"; knowledge: Knowledge; notice?: string }
  | { kind: "remove"; knowledge: Knowledge };

const grantNote = () => activeIntl().formatMessage(viewText.viewGrantNote);

/** Knowledge bases: create an own base (Colmenis) and fill it, register a
 * granted Bedrock base in one community, edit, remove, and give a paused base
 * its community. */
export function KnowledgeView({
  client,
  orgId,
  community,
  communities,
  readOnly = false,
  uploader = putObject,
}: {
  client: AdminClient;
  orgId: string;
  /** Show only the bases this community owns. */
  community?: AdminCommunity | undefined;
  /** The communities a base may be put in; none where Builderlab does not
   * name them. */
  communities?: readonly AdminCommunity[] | undefined;
  /** Registering a Bedrock base, and editing or removing any base, is an
   * organization administrator's: a community administrator reads the list
   * and creates and fills own bases of their communities. */
  readOnly?: boolean;
  /** Sends a file's bytes to the presigned URL; see `putObject`. */
  uploader?: ObjectUploader;
}) {
  const bases = useLoad(
    (signal) =>
      client.listKnowledge(orgId, signal, { communityId: community?.id }),
    `${orgId}|${community?.id ?? ""}`,
  );
  const intl = activeIntl();
  const [dialog, setDialog] = useState<Dialogs>();
  const [openId, setOpenId] = useState<string>();

  if (bases.state.kind === "loading")
    return (
      <LoadingRegion pending label={intl.formatMessage(viewText.viewLoading)}>
        <div className="min-h-24" />
      </LoadingRegion>
    );
  if (bases.state.kind === "failed")
    return (
      <LoadFailure
        error={bases.state.error}
        onRetry={bases.reload}
        what={intl.formatMessage(viewText.viewLoadWhat)}
      />
    );
  const { available } = bases.state.value;
  const { knowledge } = bases.state.value;
  const known = communities ?? [];
  const canChange = !readOnly && known.length > 0;
  const nameOf = (id: string) =>
    known.find((c) => c.id === id)?.name ??
    intl.formatMessage(viewText.viewRemovedCommunity);
  const canCreate = known.length > 0;
  const opened = knowledge.find((base) => base.knowledgeId === openId);
  if (opened)
    return (
      <OwnKnowledgeDetail
        client={client}
        orgId={orgId}
        knowledge={opened}
        communityName={nameOf(opened.communityId)}
        uploader={uploader}
        onBack={() => {
          setOpenId(undefined);
          bases.reload();
        }}
      />
    );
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
        title={intl.formatMessage(viewText.viewTitle)}
        subtitle={
          community
            ? intl.formatMessage(knowledgeText.subtitleCommunity, {
                name: community.name,
              })
            : intl.formatMessage(knowledgeText.subtitleAll)
        }
        actions={
          <>
            {!readOnly && (
              <Button
                disabled={available.length === 0 || !canChange}
                onClick={() => setDialog({ kind: "register" })}
              >
                <PlusIcon size={16} aria-hidden="true" />{" "}
                {intl.formatMessage(viewText.viewRegister)}
              </Button>
            )}
            <Button
              variant="prominent"
              disabled={!canCreate}
              onClick={() => setDialog({ kind: "create" })}
            >
              <PlusIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.createAction)}
            </Button>
          </>
        }
      />
      {readOnly && (
        <p className="m-0 text-body-sm text-subtle">
          {intl.formatMessage(ownKnowledgeText.readOnlyNote)}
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
          title={intl.formatMessage(viewText.viewEmptyTitle)}
          description={
            readOnly
              ? canCreate
                ? intl.formatMessage(ownKnowledgeText.emptyCreateOnly)
                : intl.formatMessage(viewText.viewEmptyShared)
              : available.length === 0
                ? canCreate
                  ? intl.formatMessage(ownKnowledgeText.emptyCreate)
                  : grantNote()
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
                    intl.formatMessage(
                      base.provider === "colmenis"
                        ? ownKnowledgeText.rowOwn
                        : ownKnowledgeText.rowBedrock,
                    ),
                    base.paused
                      ? intl.formatMessage(knowledgeText.rowPaused)
                      : storeText(base),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  actions={
                    readOnly && base.provider !== "colmenis" ? undefined : (
                      <>
                        {base.provider === "colmenis" && (
                          <Button
                            size="sm"
                            variant="prominent"
                            aria-label={intl.formatMessage(
                              ownKnowledgeText.openActionFor,
                              { name: base.name },
                            )}
                            onClick={() => setOpenId(base.knowledgeId)}
                          >
                            {intl.formatMessage(ownKnowledgeText.openAction)}
                          </Button>
                        )}
                        {!readOnly && base.paused && (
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
                        {!readOnly && (
                          <Button
                            size="sm"
                            aria-label={intl.formatMessage(
                              viewText.viewEditAria,
                              {
                                name: base.name,
                              },
                            )}
                            disabled={!canChange}
                            onClick={() =>
                              setDialog({ kind: "edit", knowledge: base })
                            }
                          >
                            {intl.formatMessage(commonText.edit)}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="destructive"
                          aria-label={intl.formatMessage(
                            viewText.viewRemoveAria,
                            {
                              name: base.name,
                            },
                          )}
                          onClick={() =>
                            setDialog({ kind: "remove", knowledge: base })
                          }
                        >
                          {intl.formatMessage(commonText.remove)}
                        </Button>
                      </>
                    )
                  }
                />
              </li>
            ))}
          </ul>
          {!readOnly && available.length === 0 && (
            <p className="m-0 text-caption text-subtle">{grantNote()}</p>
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
              notice: intl.formatMessage(commonText.latestNotice),
            });
          }}
          onGone={() => {
            close();
            bases.reload();
          }}
        />
      )}
      {dialog?.kind === "create" && (
        <OwnKnowledgeForm
          client={client}
          orgId={orgId}
          communities={known}
          defaultCommunityId={community?.id}
          onClose={close}
          onCreated={(created) => {
            close();
            bases.reload();
            setOpenId(created.knowledgeId);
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
  const intl = activeIntl();
  const { pending, error, run } = useSubmit();
  return (
    <AlertDialog
      title={intl.formatMessage(viewText.viewRemoveTitle, {
        name: knowledge.name,
      })}
      description={intl.formatMessage(
        knowledge.provider === "colmenis"
          ? ownKnowledgeText.removeOwnDescription
          : knowledgeText.removeDescription,
      )}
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
                await client.deleteKnowledge(
                  orgId,
                  knowledge.knowledgeId,
                  signal,
                );
              }).then((done) => done && onRemoved())
            }
          >
            {intl.formatMessage(viewText.viewRemoveConfirm)}
          </Button>
        </>
      }
    >
      {error !== undefined && <ErrorLine error={error} />}
    </AlertDialog>
  );
}
