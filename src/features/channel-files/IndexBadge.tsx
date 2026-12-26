import { Badge } from "../../shared/design-system/ui/Badge";
import type { FileEntry } from "./types";

const LABELS = {
  pending: "Waiting to index",
  indexing: "Indexing",
  indexed: "Indexed",
  failed: "Index failed",
  too_large: "Too large to index",
  unsupported: "Not searchable",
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
        {LABELS[entry.indexState]}
      </Badge>
      {entry.indexState === "failed" && entry.indexReason && (
        <span className="text-body-sm text-subtle">{entry.indexReason}</span>
      )}
    </>
  );
}
