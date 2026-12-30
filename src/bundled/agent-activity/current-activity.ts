import type { ActivityRecord } from "../../features/agents/activity-records";
import {
  activityTranscript,
  type TranscriptItem,
} from "../../features/agents/activity-transcript";
import { activityPresentation } from "./activity-presentation";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "../../features/agents/text";

const txt = plain(
  defineMessages({
    thinking: {
      id: "agentActivity.current.thinking",
      defaultMessage: "Thinking",
    },
    plan: { id: "agentActivity.current.plan", defaultMessage: "Plan" },
    response: {
      id: "agentActivity.current.response",
      defaultMessage: "Response",
    },
    failed: { id: "agentActivity.current.failed", defaultMessage: "Failed" },
    completed: {
      id: "agentActivity.current.completed",
      defaultMessage: "Completed",
    },
    pending: { id: "agentActivity.current.pending", defaultMessage: "Pending" },
    running: { id: "agentActivity.current.running", defaultMessage: "Running" },
    titleStatus: {
      id: "agentActivity.current.titleStatus",
      defaultMessage: "{title} · {status}",
    },
  }),
);

/** Compact preview of an agent's current turn from its activity records. */
export function currentActivity(
  records: readonly ActivityRecord[],
  turns: readonly { turnId: string; state: string }[],
) {
  const agent = records[0]?.agent;
  if (!agent) return;
  const live = new Set(
    turns.filter((turn) => turn.state === "working").map((turn) => turn.turnId),
  );
  const entries = activityTranscript(records, { agent })
    .turns.filter((turn) => live.has(turn.turnId))
    .flatMap((turn) => turn.items)
    .filter((item) =>
      ["tool", "thought", "message", "plan"].includes(item.type),
    )
    .sort((a, b) => b.at - a.at);
  const latest = entries.find((item) => item.type === "tool") ?? entries[0];
  if (!latest) return;
  const presentation =
    latest.type === "tool" ? activityPresentation(latest) : undefined;
  const title =
    presentation?.title ??
    (latest.type === "thought"
      ? t(txt.thinking)
      : latest.type === "plan"
        ? t(txt.plan)
        : t(txt.response));
  const status =
    latest.type === "tool"
      ? presentation?.shellOutput?.failed || latest.status === "failed"
        ? t(txt.failed)
        : latest.status === "completed"
          ? t(txt.completed)
          : latest.status === "pending"
            ? t(txt.pending)
            : latest.status === "in_progress"
              ? t(txt.running)
              : ""
      : "";
  const detail = presentation?.target ?? text(latest);
  return {
    title: status ? t(txt.titleStatus, { title, status }) : title,
    detail: detail.length > 240 ? `${detail.slice(0, 240)}…` : detail,
  };
}

function text(item: TranscriptItem): string {
  if (item.type === "message" || item.type === "thought") return item.text;
  if (item.type === "plan")
    return item.entries.map((entry) => entry.content).join("\n");
  return "";
}
