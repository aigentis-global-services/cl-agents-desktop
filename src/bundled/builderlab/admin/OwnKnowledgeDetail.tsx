import { useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { LoadingRegion } from "../../../shared/design-system/ui/LoadingRegion";
import {
  ArrowLeftIcon,
  ArrowsClockwiseIcon,
  PencilSimpleIcon,
} from "../../../shared/design-system/icons";
import type { AdminClient } from "./client";
import { dateTime, fileSize, spendMoney } from "./format";
import { KnowledgeFiles } from "./KnowledgeFiles";
import { KnowledgeSources } from "./KnowledgeSources";
import { OwnKnowledgeEditForm } from "./OwnKnowledgeEditForm";
import { knowledgeText } from "./knowledge-text";
import { ownKnowledgeText } from "./own-knowledge-text";
import { LoadFailure } from "./parts";
import type { Knowledge } from "./schema";
import type { ObjectUploader } from "./upload";
import { useLoad } from "./use-load";

import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";

const detailText = plain(
  defineMessages({
    detailLoading: {
      id: "admin.knowledge.detailLoading",
      defaultMessage: "Loading knowledge base",
    },
    detailLoadWhat: {
      id: "admin.knowledge.detailLoadWhat",
      defaultMessage: "the knowledge base",
    },
  }),
);

/** One own base: its status, what it holds, its vector store state, this
 * month's spend, its files and its Git and web sources. */
export function OwnKnowledgeDetail({
  client,
  orgId,
  knowledge: listed,
  communityName,
  uploader,
  onBack,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  communityName: string;
  uploader: ObjectUploader;
  onBack(): void;
}) {
  const intl = activeIntl();
  // The version being shown: an edit or a reload after a conflict replaces it.
  const [knowledge, setKnowledge] = useState(listed);
  const [editing, setEditing] = useState(false);
  const [round, setRound] = useState(0);
  const status = useLoad(
    (signal) => client.knowledgeStatus(orgId, knowledge.knowledgeId, signal),
    `${knowledge.knowledgeId}|${round}`,
  );
  const spend = useLoad(
    (signal) => client.spendSummary(orgId, signal),
    `${orgId}|${round}`,
  );
  const spent =
    spend.state.kind === "ready"
      ? spend.state.value.knowledge?.find(
          (row) => row.knowledgeId === knowledge.knowledgeId,
        )
      : undefined;
  const store = knowledge.vectorStore.state;
  const storeText =
    store === "registered"
      ? knowledgeText.storeRegistered
      : store === "pending"
        ? knowledgeText.storePending
        : store === "failed"
          ? knowledgeText.storeFailed
          : undefined;

  return (
    <div className="grid gap-5">
      {editing && (
        <OwnKnowledgeEditForm
          client={client}
          orgId={orgId}
          knowledge={knowledge}
          onClose={() => setEditing(false)}
          onSaved={(saved) => {
            setKnowledge(saved);
            setEditing(false);
          }}
          onLatest={(latest) => {
            if (!latest) return onBack();
            setKnowledge(latest);
          }}
        />
      )}
      <InlineHeader
        title={knowledge.name}
        subtitle={knowledge.description}
        actions={
          <>
            <Button onClick={onBack}>
              <ArrowLeftIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.back)}
            </Button>
            <Button onClick={() => setEditing(true)}>
              <PencilSimpleIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.editAction)}
            </Button>
            <Button onClick={() => setRound((n) => n + 1)}>
              <ArrowsClockwiseIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(ownKnowledgeText.refresh)}
            </Button>
          </>
        }
      />
      <p className="m-0 text-body-sm text-subtle">
        {[
          intl.formatMessage(knowledgeText.rowCommunity, {
            name: communityName,
          }),
          storeText ? intl.formatMessage(storeText) : undefined,
          knowledge.paused
            ? intl.formatMessage(knowledgeText.rowPaused)
            : undefined,
        ]
          .filter(Boolean)
          .join(" · ")}
      </p>
      {status.state.kind === "loading" ? (
        <LoadingRegion
          pending
          label={intl.formatMessage(detailText.detailLoading)}
        >
          <div className="min-h-24" />
        </LoadingRegion>
      ) : status.state.kind === "failed" ? (
        <LoadFailure
          error={status.state.error}
          onRetry={status.reload}
          what={intl.formatMessage(detailText.detailLoadWhat)}
        />
      ) : (
        <>
          {status.state.value.status === "archived" && (
            <p role="status" className="m-0 text-body-sm">
              {intl.formatMessage(ownKnowledgeText.statusArchived)}
            </p>
          )}
          <section
            aria-label={intl.formatMessage(ownKnowledgeText.statsLabel)}
            className="grid gap-1 text-body-sm"
          >
            <p className="m-0">
              {intl.formatMessage(ownKnowledgeText.statFiles, {
                count: status.state.value.stats.files,
              })}{" "}
              ·{" "}
              {intl.formatMessage(ownKnowledgeText.statBytes, {
                size: fileSize(status.state.value.stats.bytes),
              })}{" "}
              ·{" "}
              {intl.formatMessage(ownKnowledgeText.statPages, {
                count: status.state.value.stats.indexedPages,
              })}
            </p>
            <p className="m-0 text-subtle">
              {status.state.value.stats.lastIndexedAt
                ? intl.formatMessage(ownKnowledgeText.statLastIndexed, {
                    when: dateTime(status.state.value.stats.lastIndexedAt),
                  })
                : intl.formatMessage(ownKnowledgeText.statNeverIndexed)}
            </p>
            {spent && (
              <p className="m-0 text-subtle">
                {intl.formatMessage(ownKnowledgeText.spendThisMonth, {
                  amount: spendMoney(spent.spendUsd),
                })}
              </p>
            )}
            <p className="m-0 text-caption text-subtle">
              {intl.formatMessage(ownKnowledgeText.indexNote)}
            </p>
          </section>
          <KnowledgeFiles
            client={client}
            orgId={orgId}
            knowledge={knowledge}
            uploader={uploader}
            archived={status.state.value.status === "archived"}
            refreshKey={round}
            onChanged={status.reload}
          />
          <KnowledgeSources
            client={client}
            orgId={orgId}
            knowledge={knowledge}
            sources={status.state.value.sources}
            archived={status.state.value.status === "archived"}
            // A source brings and takes away files, and its runs spend.
            onChanged={() => setRound((n) => n + 1)}
          />
        </>
      )}
    </div>
  );
}
