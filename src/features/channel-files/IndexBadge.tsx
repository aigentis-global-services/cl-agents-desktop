import { Badge } from "../../shared/design-system/ui/Badge";
import type { FileEntry } from "./types";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    pending: {
      id: "channelFiles.index.pending",
      defaultMessage: "Waiting to index",
    },
    indexing: { id: "channelFiles.index.indexing", defaultMessage: "Indexing" },
    indexed: { id: "channelFiles.index.indexed", defaultMessage: "Indexed" },
    failed: { id: "channelFiles.index.failed", defaultMessage: "Index failed" },
    tooLarge: {
      id: "channelFiles.index.tooLarge",
      defaultMessage: "Too large to index",
    },
    unsupported: {
      id: "channelFiles.index.unsupported",
      defaultMessage: "Not searchable",
    },
  }),
);

const LABELS = {
  pending: uiText.pending,
  indexing: uiText.indexing,
  indexed: uiText.indexed,
  failed: uiText.failed,
  too_large: uiText.tooLarge,
  unsupported: uiText.unsupported,
} as const;

/** The file's knowledge state. Nothing shows while knowledge is off. */
export function IndexBadge({
  entry,
}: {
  entry: Pick<FileEntry, "indexState" | "indexReason">;
}) {
  if (entry.indexState === "off") return null;
  return (
    <>
      <Badge tone={entry.indexState === "indexed" ? "success" : "neutral"}>
        {activeIntl().formatMessage(LABELS[entry.indexState])}
      </Badge>
      {entry.indexState === "failed" && entry.indexReason && (
        <span className="text-body-sm text-subtle">{entry.indexReason}</span>
      )}
    </>
  );
}
