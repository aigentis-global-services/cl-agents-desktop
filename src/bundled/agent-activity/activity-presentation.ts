import type { ToolItem } from "../../features/agents/activity-transcript";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { t } from "../../features/agents/text";

const txt = plain(
  defineMessages({
    runCommand: {
      id: "agentActivity.presentation.runCommand",
      defaultMessage: "Run command",
    },
    readFile: {
      id: "agentActivity.presentation.readFile",
      defaultMessage: "Read file",
    },
    editFile: {
      id: "agentActivity.presentation.editFile",
      defaultMessage: "Edit file",
    },
    viewImage: {
      id: "agentActivity.presentation.viewImage",
      defaultMessage: "View image",
    },
    exitCode: {
      id: "agentActivity.presentation.exitCode",
      defaultMessage: "Exit code {code}",
    },
    timedOut: {
      id: "agentActivity.presentation.timedOut",
      defaultMessage: "Command timed out",
    },
    truncated: {
      id: "agentActivity.presentation.truncated",
      defaultMessage: "Output was truncated by the tool",
    },
  }),
);
const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
function parsed(value: string) {
  try {
    return object(JSON.parse(value));
  } catch {
    return;
  }
}
function basename(value: unknown): string | undefined {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    /[/\\]$/.test(value) ||
    /[\r\n]/.test(value)
  )
    return;
  const name = value.split(/[/\\]/).at(-1);
  return name && name !== "." && name !== ".." ? name : undefined;
}

/** Display only. Never feeds send association, status, permissions or execution. */
export function activityPresentation(entry: ToolItem) {
  const input = parsed(entry.input);
  const name = entry.title;
  let title = entry.title,
    target: string | undefined;
  if (name === "buzz-dev-mcp__shell") {
    title = t(txt.runCommand);
    const line =
      typeof input?.command === "string"
        ? input.command
            .split(/\r?\n/)
            .find((part) => part.trim())
            ?.replace(/\p{Cc}/gu, " ")
            .trim()
        : undefined;
    target = line
      ? `${line.slice(0, 90)}${line.length > 90 ? "…" : ""}`
      : undefined;
  } else if (
    name === "buzz-dev-mcp__read_file" ||
    name === "buzz-dev-mcp__str_replace" ||
    name === "buzz-dev-mcp__view_image"
  ) {
    target = basename(input?.path);
    title = target
      ? name.endsWith("read_file")
        ? t(txt.readFile)
        : name.endsWith("str_replace")
          ? t(txt.editFile)
          : t(txt.viewImage)
      : entry.title;
  }
  // Only unwrap the observed shell wrapper. Missing/malformed fields retain the
  // exact output text; raw source is accessible for every presentation below.
  const result =
    name === "buzz-dev-mcp__shell" ? parsed(entry.output) : undefined;
  const shellOutput =
    result &&
    typeof result.stdout === "string" &&
    typeof result.stderr === "string" &&
    Number.isInteger(result.exit_code) &&
    typeof result.timed_out === "boolean" &&
    typeof result.stdout_truncated === "boolean" &&
    typeof result.stderr_truncated === "boolean"
      ? {
          stdout: result.stdout,
          stderr: result.stderr,
          failed: result.exit_code !== 0 || result.timed_out,
          note: [
            result.exit_code !== 0
              ? t(txt.exitCode, { code: Number(result.exit_code) })
              : "",
            result.timed_out ? t(txt.timedOut) : "",
            result.stdout_truncated || result.stderr_truncated
              ? t(txt.truncated)
              : "",
          ]
            .filter(Boolean)
            .join(" · "),
        }
      : undefined;
  const command =
    name === "buzz-dev-mcp__shell" && typeof input?.command === "string"
      ? input.command
      : undefined;
  return { title, target, shellOutput, command };
}
