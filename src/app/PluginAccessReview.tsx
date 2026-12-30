import { useActiveLocale } from "../i18n/locale";
import { type Ref, useContext, useSyncExternalStore } from "react";
import { AgentsContext } from "../features/agents/react";
import type { RegisteredAgentType } from "../features/agents/service";

import { pluginSection } from "../features/agent-harness/sections";
import type { PluginManifest } from "../plugins/api";
import { Accordion } from "../shared/design-system/ui/Accordion";
import { Button } from "../shared/design-system/ui/Button";
import {
  GlobeIcon,
  FolderOpenIcon,
  PlugIcon,
  TerminalWindowIcon,
  MonitorIcon,
} from "../shared/design-system/icons/index";
import styles from "./PluginImport.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    pluginsReviewProgram: {
      id: "plugins.review.program",
      defaultMessage: "Program:",
    },
    pluginsReviewArguments: {
      id: "plugins.review.arguments",
      defaultMessage: "Arguments{hasArgs, select, yes {:} other {: none}}",
    },
    pluginsReviewArgument: {
      id: "plugins.review.argument",
      defaultMessage: "Argument {number}",
    },
    pluginsReviewExecTitle: {
      id: "plugins.review.execTitle",
      defaultMessage: "Agent execution:",
    },
    pluginsReviewExecLabel: {
      id: "plugins.review.execLabel",
      defaultMessage: "Run {name} on another host",
    },
    pluginsReviewExecHint: {
      id: "plugins.review.execHint",
      defaultMessage:
        "Can run native agent code and read files on that host. Colmenis keeps the agent's identity.",
    },
    pluginsReviewHooksTitle: {
      id: "plugins.review.hooksTitle",
      defaultMessage: "Agent hooks:",
    },
    pluginsReviewHooksLabel: {
      id: "plugins.review.hooksLabel",
      defaultMessage: "Observe and influence {name}",
    },
    pluginsReviewHooksHint: {
      id: "plugins.review.hooksHint",
      defaultMessage: "Can read hook events and change or block agent actions.",
    },
    pluginsReviewPromptTitle: {
      id: "plugins.review.promptTitle",
      defaultMessage: "Agent instructions:",
    },
    pluginsReviewPromptName: {
      id: "plugins.review.promptName",
      defaultMessage: "Agent instructions {title}",
    },
    pluginsReviewPromptLabel: {
      id: "plugins.review.promptLabel",
      defaultMessage: "Replace the {title} instructions for agents",
    },
    pluginsReviewPromptHint: {
      id: "plugins.review.promptHint",
      defaultMessage:
        "Can replace this part of the base instructions in chats it manages.",
    },
    pluginsReviewPromptDetails: {
      id: "plugins.review.promptDetails",
      defaultMessage:
        "In a chat this plugin manages, agents get the plugin’s text for {title} in place of the text Colmenis gives them.{owner, select, yes { Your own choice for this part in Settings → Agent setup still applies there.} other {}} When this plugin first manages a Codex chat that an earlier Colmenis version started, that chat starts over once, without its earlier context; on another computer, it asks for a new session.",
    },
    pluginsReviewCommandTitle: {
      id: "plugins.review.commandTitle",
      defaultMessage: "Command {id}:",
    },
    pluginsReviewCommandLabel: {
      id: "plugins.review.commandLabel",
      defaultMessage: "Run {program}",
    },
    pluginsReviewCommandHint: {
      id: "plugins.review.commandHint",
      defaultMessage: "Run a program on your computer.",
    },
    pluginsReviewInput: {
      id: "plugins.review.input",
      defaultMessage:
        "Input: {limited, select, no {none} other {up to {bytes} bytes}}",
    },
    pluginsReviewOutput: {
      id: "plugins.review.output",
      defaultMessage: "Output: up to {bytes} bytes",
    },
    pluginsReviewOriginTitle: {
      id: "plugins.review.originTitle",
      defaultMessage: "HTTPS origin:",
    },
    pluginsReviewOriginName: {
      id: "plugins.review.originName",
      defaultMessage: "HTTPS origin {origin}",
    },
    pluginsReviewOriginLabel: {
      id: "plugins.review.originLabel",
      defaultMessage: "Connect to {origin}",
    },
    pluginsReviewOriginHint: {
      id: "plugins.review.originHint",
      defaultMessage:
        "Colmenis can make HTTPS requests to this address for the plugin.",
    },
    pluginsReviewImagesTitle: {
      id: "plugins.review.imagesTitle",
      defaultMessage: "Public images:",
    },
    pluginsReviewImagesLabel: {
      id: "plugins.review.imagesLabel",
      defaultMessage: "Contact any public website for images",
    },
    pluginsReviewImagesHint: {
      id: "plugins.review.imagesHint",
      defaultMessage:
        "The plugin picks the address, so it can send what it knows to any site in that address. Only images come back, without your cookies.",
    },
    pluginsReviewImagesDetails: {
      id: "plugins.review.imagesDetails",
      defaultMessage:
        "Each request goes to port 443 on a public address and follows no redirect: the plugin sees where a redirect points and decides whether to ask again. Only PNG, JPEG, GIF, WebP and AVIF images are returned. The address check can't recognize internal sites that resolve to public addresses, such as those reached through a company VPN, so the plugin has to refuse those itself. Sites see your IP address.",
    },
    pluginsReviewPagesTitle: {
      id: "plugins.review.pagesTitle",
      defaultMessage: "Public pages:",
    },
    pluginsReviewPagesLabel: {
      id: "plugins.review.pagesLabel",
      defaultMessage: "Contact any public website for link previews",
    },
    pluginsReviewPagesHint: {
      id: "plugins.review.pagesHint",
      defaultMessage:
        "The plugin picks the address, so it can send what it knows to any site in that address. Only a page's title, description, site name, image and icon come back, without your cookies.",
    },
    pluginsReviewPagesDetails: {
      id: "plugins.review.pagesDetails",
      defaultMessage:
        "Each request goes to port 443 on a public address and follows no redirect: the plugin sees where a redirect points and decides whether to ask again. Colmenis reads at most the page's head and returns only its preview fields, never the page itself. The address check can't recognize internal sites that resolve to public addresses, such as those reached through a company VPN, so the plugin has to refuse those itself. Sites see your IP address.",
    },
    pluginsReviewFederatedTitle: {
      id: "plugins.review.federatedTitle",
      defaultMessage: "Federated authority {authority}:",
    },
    pluginsReviewFederatedHint: {
      id: "plugins.review.federatedHint",
      defaultMessage:
        "Colmenis can call this route with your community session for the plugin.",
    },
    pluginsReviewProcessTitle: {
      id: "plugins.review.processTitle",
      defaultMessage: "Process {id}:",
    },
    pluginsReviewProcessLabel: {
      id: "plugins.review.processLabel",
      defaultMessage: "Start {program}",
    },
    pluginsReviewProcessHint: {
      id: "plugins.review.processHint",
      defaultMessage:
        "Can start a background process with additional arguments, using your account’s full access.",
    },
    pluginsReviewBundled: {
      id: "plugins.review.bundled",
      defaultMessage: "Bundled with Colmenis.",
    },
    pluginsReviewArtifact: {
      id: "plugins.review.artifact",
      defaultMessage: "Executable artifact:",
    },
    pluginsReviewSha: { id: "plugins.review.sha", defaultMessage: "SHA-256:" },
    pluginsReviewSibling: {
      id: "plugins.review.sibling",
      defaultMessage: "Sibling",
    },
    pluginsReviewProcessDetails: {
      id: "plugins.review.processDetails",
      defaultMessage:
        "Allows further arguments and standard input, with your account’s full access.",
    },
    pluginsReviewMcpTitle: {
      id: "plugins.review.mcpTitle",
      defaultMessage: "MCP servers:",
    },
    pluginsReviewMcpLabel: {
      id: "plugins.review.mcpLabel",
      defaultMessage: "Provide tools to local agents",
    },
    pluginsReviewMcpHint: {
      id: "plugins.review.mcpHint",
      defaultMessage:
        "Exposes plugin tools through Colmenis’s local MCP server.",
    },
    pluginsReviewMcpDetails: {
      id: "plugins.review.mcpDetails",
      defaultMessage: "Tools served to local agents over loopback HTTP.",
    },
    pluginsReviewManagedTitle: {
      id: "plugins.review.managedTitle",
      defaultMessage: "Managed files:",
    },
    pluginsReviewManagedLabel: {
      id: "plugins.review.managedLabel",
      defaultMessage: "Save temporary plugin files",
    },
    pluginsReviewManagedHint: {
      id: "plugins.review.managedHint",
      defaultMessage:
        "Save up to 16 MiB at a time in host-selected private storage, without file-reading access.",
    },
    pluginsReviewManagedDetails: {
      id: "plugins.review.managedDetails",
      defaultMessage:
        "Shared storage is limited to 64 MiB and 16 files; any plugin can fill it. Files normally remain for 24 hours, survive plugin unload and app restart, and are removed on a later save after expiry. Explicit app-data erase or user deletion can remove them sooner. This does not grant file reading or arbitrary-path writes.",
    },
    pluginsReviewFilesTitle: {
      id: "plugins.review.filesTitle",
      defaultMessage: "Files:",
    },
    pluginsReviewFilesLabel: {
      id: "plugins.review.filesLabel",
      defaultMessage: "Read your files",
    },
    pluginsReviewFilesHint: {
      id: "plugins.review.filesHint",
      defaultMessage:
        "Can read any file your account can, and create folders it resolves.",
    },
    pluginsReviewFilesDetails: {
      id: "plugins.review.filesDetails",
      defaultMessage:
        "Reads files and resolves folders with your account’s full access.",
    },
    pluginsReviewChanged: {
      id: "plugins.review.changed",
      defaultMessage: "(changed)",
    },
    pluginsReviewAdded: {
      id: "plugins.review.added",
      defaultMessage: "(added)",
    },
    pluginsReviewRemovedPrefix: {
      id: "plugins.review.removedPrefix",
      defaultMessage: "Removed:",
    },
    pluginsReviewDetailsLabel: {
      id: "plugins.review.detailsLabel",
      defaultMessage: "{name} details",
    },
    pluginsReviewRemovedDetailsLabel: {
      id: "plugins.review.removedDetailsLabel",
      defaultMessage: "Removed {name} details",
    },
    pluginsReviewPreviously: {
      id: "plugins.review.previously",
      defaultMessage: "Previously",
    },
    pluginsReviewAfterUpdate: {
      id: "plugins.review.afterUpdate",
      defaultMessage: "After this update",
    },
    pluginsReviewDeclaredScopes: {
      id: "plugins.review.declaredScopes",
      defaultMessage: "Declared scopes",
    },
    pluginsReviewNoCapabilities: {
      id: "plugins.review.noCapabilities",
      defaultMessage: "No additional capabilities declared.",
    },
    pluginsReviewComputerAccess: {
      id: "plugins.review.computerAccess",
      defaultMessage: "Computer access",
    },
    pluginsReviewAccessChanges: {
      id: "plugins.review.accessChanges",
      defaultMessage: "Declared access changes",
    },
    pluginsReviewNoAccessChanges: {
      id: "plugins.review.noAccessChanges",
      defaultMessage: "No declared access changes",
    },
    pluginsReviewGroupAdded: {
      id: "plugins.review.groupAdded",
      defaultMessage: "Added",
    },
    pluginsReviewGroupChanged: {
      id: "plugins.review.groupChanged",
      defaultMessage: "Changed",
    },
    pluginsReviewGroupRemoved: {
      id: "plugins.review.groupRemoved",
      defaultMessage: "Removed",
    },
    pluginsReviewGroupAddedLabel: {
      id: "plugins.review.groupAddedLabel",
      defaultMessage: "Added declarations",
    },
    pluginsReviewGroupChangedLabel: {
      id: "plugins.review.groupChangedLabel",
      defaultMessage: "Changed declarations",
    },
    pluginsReviewGroupRemovedLabel: {
      id: "plugins.review.groupRemovedLabel",
      defaultMessage: "Removed declarations",
    },
    pluginsReviewBeyondUpdate: {
      id: "plugins.review.beyondUpdate",
      defaultMessage:
        "Plugins can access your computer beyond these declarations. Only update code you trust.",
    },
    pluginsReviewComputerAccessTitle: {
      id: "plugins.review.computerAccessTitle",
      defaultMessage: "Computer access",
    },
    pluginsReviewComputerAccessHint: {
      id: "plugins.review.computerAccessHint",
      defaultMessage: "Can access files and run programs on your computer.",
    },
    pluginsReviewSafety: {
      id: "plugins.review.safety",
      defaultMessage: "Plugin safety",
    },
    pluginsReviewBeyondTitle: {
      id: "plugins.review.beyondTitle",
      defaultMessage: "Access beyond this list",
    },
    pluginsReviewNotSandboxed: {
      id: "plugins.review.notSandboxed",
      defaultMessage:
        "Plugins aren’t sandboxed. They can access your computer beyond these declarations, even when no additional capabilities are listed.",
    },
    pluginsReviewDeclarationsNote: {
      id: "plugins.review.declarationsNote",
      defaultMessage:
        "These declarations describe what the plugin asks Colmenis to do. They don’t limit what its code can do.",
    },
    pluginsReviewViewUnchanged: {
      id: "plugins.review.viewUnchanged",
      defaultMessage: "View unchanged declarations",
    },
  }),
);

const noSubscribe = () => () => {};
const noTypes = () => EMPTY_TYPES;
const EMPTY_TYPES: readonly RegisteredAgentType[] = [];

function ProgramDetails({
  program,
  args,
}: {
  program: string;
  args: readonly string[];
}) {
  const intl = activeIntl();
  return (
    <>
      <p className="mb-2 mt-1">
        {intl.formatMessage(messages.pluginsReviewProgram)}{" "}
        <code className={styles.sourcePath}>{program}</code>
      </p>
      <p className="mb-1 mt-0">
        {intl.formatMessage(messages.pluginsReviewArguments, {
          hasArgs: args.length ? "yes" : "no",
        })}
      </p>
      {args.length > 0 && (
        <ol className="m-0 list-decimal space-y-2 pl-6">
          {args.map((argument, index) => (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: Argument position is its identity; repeated values are valid.
              key={index}
              aria-label={intl.formatMessage(messages.pluginsReviewArgument, {
                number: index + 1,
              })}
            >
              <pre className="m-0 whitespace-pre-wrap break-words">
                <code className={styles.sourcePath}>{argument}</code>
              </pre>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}

function hostDeclarations(
  manifest: PluginManifest,
  types: readonly RegisteredAgentType[],
) {
  const intl = activeIntl();
  return [
    ...(manifest.host?.agentExecution ?? []).map((harness) => ({
      key: `agentExecution:${harness}`,
      signature: `Agent execution: ${harness}`,
      title: intl.formatMessage(messages.pluginsReviewExecTitle),
      label: intl.formatMessage(messages.pluginsReviewExecLabel, {
        name: types.find((type) => type.key === harness)?.title ?? harness,
      }),
      hint: intl.formatMessage(messages.pluginsReviewExecHint),
      icon: PlugIcon,
      details: <code className={styles.sourcePath}>{harness}</code>,
    })),
    ...(manifest.host?.agentHooks ?? []).map((harness) => ({
      key: `agentHooks:${harness}`,
      signature: `Agent hooks: ${harness}`,
      title: intl.formatMessage(messages.pluginsReviewHooksTitle),
      label: intl.formatMessage(messages.pluginsReviewHooksLabel, {
        name: types.find((type) => type.key === harness)?.title ?? harness,
      }),
      hint: intl.formatMessage(messages.pluginsReviewHooksHint),
      icon: PlugIcon,
      details: <code className={styles.sourcePath}>{harness}</code>,
    })),
    ...(manifest.host?.agentPromptSections ?? []).map((id) => {
      const section = pluginSection(id);
      const title = section?.title ?? id;
      return {
        key: `agentPromptSections:${id}`,
        signature: `Agent instructions: ${id}`,
        title: intl.formatMessage(messages.pluginsReviewPromptTitle),
        name: intl.formatMessage(messages.pluginsReviewPromptName, { title }),
        label: intl.formatMessage(messages.pluginsReviewPromptLabel, { title }),
        hint: intl.formatMessage(messages.pluginsReviewPromptHint),
        icon: PlugIcon,
        details: (
          <p className="m-0">
            {intl.formatMessage(messages.pluginsReviewPromptDetails, {
              title,
              owner: section?.owner ? "yes" : "no",
            })}
          </p>
        ),
      };
    }),
    ...(manifest.host?.commands ?? []).map((command) => ({
      key: `command:${command.id}`,
      signature: `Command ${command.id}: ${JSON.stringify([command.program, ...command.args])} · input: ${command.maxInputBytes === undefined ? "none" : `up to ${command.maxInputBytes} bytes`} · output: up to ${command.maxOutputBytes ?? 4096} bytes`,
      title: intl.formatMessage(messages.pluginsReviewCommandTitle, {
        id: command.id,
      }),
      label: intl.formatMessage(messages.pluginsReviewCommandLabel, {
        program: command.program,
      }),
      hint: intl.formatMessage(messages.pluginsReviewCommandHint),
      icon: TerminalWindowIcon,
      details: (
        <>
          <ProgramDetails program={command.program} args={command.args} />
          <p className="mb-0 mt-2">
            {intl.formatMessage(messages.pluginsReviewInput, {
              limited: command.maxInputBytes === undefined ? "no" : "yes",
              bytes: command.maxInputBytes ?? 0,
            })}
          </p>
          <p className="m-0">
            {intl.formatMessage(messages.pluginsReviewOutput, {
              bytes: command.maxOutputBytes ?? 4096,
            })}
          </p>
        </>
      ),
    })),
    ...(manifest.host?.networkOrigins ?? []).map((origin) => ({
      key: `origin:${origin}`,
      signature: `HTTPS origin: ${origin}`,
      title: intl.formatMessage(messages.pluginsReviewOriginTitle),
      name: intl.formatMessage(messages.pluginsReviewOriginName, { origin }),
      label: intl.formatMessage(messages.pluginsReviewOriginLabel, { origin }),
      hint: intl.formatMessage(messages.pluginsReviewOriginHint),
      icon: GlobeIcon,
      details: <code className={styles.sourcePath}>{origin}</code>,
    })),
    ...(manifest.host?.publicImages
      ? [
          {
            key: "publicImages",
            signature:
              "Public images: any public HTTPS site · images returned only · no cookies",
            title: intl.formatMessage(messages.pluginsReviewImagesTitle),
            label: intl.formatMessage(messages.pluginsReviewImagesLabel),
            hint: intl.formatMessage(messages.pluginsReviewImagesHint),
            icon: GlobeIcon,
            details: (
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewImagesDetails)}
              </p>
            ),
          },
        ]
      : []),
    ...(manifest.host?.publicPages
      ? [
          {
            key: "publicPages",
            signature:
              "Public pages: any public HTTPS site · title, description and image only · no cookies",
            title: intl.formatMessage(messages.pluginsReviewPagesTitle),
            label: intl.formatMessage(messages.pluginsReviewPagesLabel),
            hint: intl.formatMessage(messages.pluginsReviewPagesHint),
            icon: GlobeIcon,
            details: (
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewPagesDetails)}
              </p>
            ),
          },
        ]
      : []),
    ...(manifest.host?.federatedIdentity?.operations ?? []).map(
      (operation) => ({
        key: `federated:${operation.method} ${operation.path}`,
        signature: `Federated authority ${manifest.host?.federatedIdentity?.authority}: ${operation.method} ${operation.path}`,
        title: intl.formatMessage(messages.pluginsReviewFederatedTitle, {
          authority: manifest.host?.federatedIdentity?.authority ?? "",
        }),
        label: `${operation.method} ${operation.path}`,
        hint: intl.formatMessage(messages.pluginsReviewFederatedHint),
        icon: GlobeIcon,
        details: <code className={styles.sourcePath}>{operation.path}</code>,
      }),
    ),
    ...(manifest.host?.processes ?? []).map((process) => ({
      key: `process:${process.id}`,
      signature: `Process ${process.id}: ${JSON.stringify([process.program, ...(process.args ?? [])])}${process.bundled ? " (bundled with Colmenis)" : ""} · artifact: ${JSON.stringify(process.artifact ?? null)} and any further arguments · stdin, full user access`,
      title: intl.formatMessage(messages.pluginsReviewProcessTitle, {
        id: process.id,
      }),
      label: intl.formatMessage(messages.pluginsReviewProcessLabel, {
        program: process.program,
      }),
      hint: intl.formatMessage(messages.pluginsReviewProcessHint),
      icon: TerminalWindowIcon,
      details: (
        <>
          <ProgramDetails program={process.program} args={process.args ?? []} />
          {process.bundled && (
            <p className="mb-0 mt-2">
              {intl.formatMessage(messages.pluginsReviewBundled)}
            </p>
          )}
          {process.artifact && (
            <div className="mt-2 break-all">
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewArtifact)}{" "}
                <code>{process.artifact.path}</code>
              </p>
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewSha)}{" "}
                <code>{process.artifact.sha256}</code>
              </p>
              {process.artifact.siblings?.map((sibling) => (
                <p className="m-0" key={sibling.name}>
                  {intl.formatMessage(messages.pluginsReviewSibling)}{" "}
                  <code>{sibling.name}</code>: <code>{sibling.sha256}</code>
                </p>
              ))}
            </div>
          )}
          <p className="mb-0 mt-2">
            {intl.formatMessage(messages.pluginsReviewProcessDetails)}
          </p>
        </>
      ),
    })),
    ...(manifest.host?.mcp
      ? [
          {
            key: "mcp",
            signature:
              "MCP servers: tools served to local agents over loopback HTTP",
            title: intl.formatMessage(messages.pluginsReviewMcpTitle),
            label: intl.formatMessage(messages.pluginsReviewMcpLabel),
            hint: intl.formatMessage(messages.pluginsReviewMcpHint),
            icon: PlugIcon,
            details: (
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewMcpDetails)}
              </p>
            ),
          },
        ]
      : []),
    ...(manifest.host?.managedFiles
      ? [
          {
            key: "managedFiles",
            signature:
              "Managed files: temporary private saves · no file reading",
            title: intl.formatMessage(messages.pluginsReviewManagedTitle),
            label: intl.formatMessage(messages.pluginsReviewManagedLabel),
            hint: intl.formatMessage(messages.pluginsReviewManagedHint),
            icon: FolderOpenIcon,
            details: (
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewManagedDetails)}
              </p>
            ),
          },
        ]
      : []),
    ...(manifest.host?.files
      ? [
          {
            key: "files",
            signature:
              "Files: read any file and resolve folders · full user access",
            title: intl.formatMessage(messages.pluginsReviewFilesTitle),
            label: intl.formatMessage(messages.pluginsReviewFilesLabel),
            hint: intl.formatMessage(messages.pluginsReviewFilesHint),
            icon: FolderOpenIcon,
            details: (
              <p className="m-0">
                {intl.formatMessage(messages.pluginsReviewFilesDetails)}
              </p>
            ),
          },
        ]
      : []),
  ];
}

export function pluginAccessIncreases(
  manifest: PluginManifest,
  previous: PluginManifest,
) {
  const granted = new Set(
    hostDeclarations(previous, []).map((item) => item.signature),
  );
  return hostDeclarations(manifest, []).some(
    (item) => !granted.has(item.signature),
  );
}

export function PluginAccessReview({
  manifest,
  previousManifest,
  unchangedOnly = false,
  unchangedTrigger,
  onShowUnchanged,
}: {
  manifest: PluginManifest;
  previousManifest?: PluginManifest | undefined;
  unchangedOnly?: boolean;
  unchangedTrigger?: Ref<HTMLButtonElement>;
  onShowUnchanged?: () => void;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const agents = useContext(AgentsContext);
  const types = useSyncExternalStore(
    agents?.subscribe ?? noSubscribe,
    agents?.types ?? noTypes,
    noTypes,
  );
  const updating = !!previousManifest;
  const declaredDetails = hostDeclarations(manifest, types);
  const previousDetails = previousManifest
    ? hostDeclarations(previousManifest, types)
    : [];
  const previousGrants = previousDetails.map((grant) => grant.signature);
  const removedDetails = previousDetails.filter(
    (grant) => !declaredDetails.some((next) => next.key === grant.key),
  );
  const addedDetails = declaredDetails.filter(
    (grant) => !previousDetails.some((previous) => previous.key === grant.key),
  );
  const changedDetails = declaredDetails.filter((grant) =>
    previousDetails.some(
      (previous) =>
        previous.key === grant.key && previous.signature !== grant.signature,
    ),
  );
  const unchangedDetails = declaredDetails.filter((grant) =>
    previousGrants.includes(grant.signature),
  );
  const hasAccessChanges =
    addedDetails.length + changedDetails.length + removedDetails.length > 0;
  function scopeItem(
    grant: ReturnType<typeof hostDeclarations>[number],
    removed = false,
    compare = updating,
  ) {
    const changed =
      compare &&
      !!previousManifest &&
      !removed &&
      !previousGrants.includes(grant.signature);
    const previous = changed
      ? previousDetails.find((item) => item.key === grant.key)
      : undefined;
    const changeLabel = changed
      ? ` ${previous ? intl.formatMessage(messages.pluginsReviewChanged) : intl.formatMessage(messages.pluginsReviewAdded)}`
      : "";
    const Icon = grant.icon;
    return {
      value: grant.signature,
      title: (
        <span className="flex items-start gap-3 text-left text-body-sm break-words">
          <Icon size={20} aria-hidden="true" className="shrink-0 text-muted" />
          <span className="min-w-0">
            <span className="block font-medium">
              {removed
                ? `${intl.formatMessage(messages.pluginsReviewRemovedPrefix)} `
                : ""}
              {grant.label}
              {changeLabel}
            </span>
            <span className="block text-muted">{grant.hint}</span>
          </span>
        </span>
      ),
      content: (
        <section
          aria-label={
            removed
              ? intl.formatMessage(messages.pluginsReviewRemovedDetailsLabel, {
                  name: String(
                    "name" in grant ? grant.name : grant.title.slice(0, -1),
                  ),
                })
              : intl.formatMessage(messages.pluginsReviewDetailsLabel, {
                  name: String(
                    "name" in grant ? grant.name : grant.title.slice(0, -1),
                  ),
                })
          }
          // biome-ignore lint/a11y/noNoninteractiveTabindex: Scroll owner supports keyboard access to long command details.
          tabIndex={0}
          className={styles.technicalDetails}
        >
          <p className="m-0 font-medium">
            {grant.title}
            {changeLabel}
          </p>
          {previous && (
            <>
              <p className="mb-2 mt-3 text-label">
                {intl.formatMessage(messages.pluginsReviewPreviously)}
              </p>
              {previous.details}
              <p className="mb-2 mt-3 text-label">
                {intl.formatMessage(messages.pluginsReviewAfterUpdate)}
              </p>
            </>
          )}
          {grant.details}
        </section>
      ),
    };
  }
  const allDeclarations = (
    <section
      aria-label={intl.formatMessage(messages.pluginsReviewDeclaredScopes)}
    >
      {(updating ? unchangedDetails : declaredDetails).length ? (
        <Accordion
          animate
          key={manifest.id}
          items={(updating ? unchangedDetails : declaredDetails).map((grant) =>
            scopeItem(grant, false, false),
          )}
        />
      ) : (
        <p className="m-0">
          {intl.formatMessage(messages.pluginsReviewNoCapabilities)}
        </p>
      )}
    </section>
  );

  const groupLabels = {
    added: {
      title: intl.formatMessage(messages.pluginsReviewGroupAdded),
      aria: intl.formatMessage(messages.pluginsReviewGroupAddedLabel),
    },
    changed: {
      title: intl.formatMessage(messages.pluginsReviewGroupChanged),
      aria: intl.formatMessage(messages.pluginsReviewGroupChangedLabel),
    },
    removed: {
      title: intl.formatMessage(messages.pluginsReviewGroupRemoved),
      aria: intl.formatMessage(messages.pluginsReviewGroupRemovedLabel),
    },
  } as const;
  if (unchangedOnly) return allDeclarations;
  return (
    <section
      aria-label={intl.formatMessage(messages.pluginsReviewComputerAccess)}
      className="text-body-sm"
    >
      {updating && (
        <section
          aria-label={intl.formatMessage(messages.pluginsReviewAccessChanges)}
          className="mb-4"
        >
          <p className="mt-0 mb-2 text-label">
            {hasAccessChanges
              ? intl.formatMessage(messages.pluginsReviewAccessChanges)
              : intl.formatMessage(messages.pluginsReviewNoAccessChanges)}
          </p>
          {(
            [
              ["added", addedDetails],
              ["changed", changedDetails],
              ["removed", removedDetails],
            ] as const
          ).map(
            ([label, grants]) =>
              grants.length > 0 && (
                <section
                  key={label}
                  aria-label={groupLabels[label].aria}
                  className="mt-3"
                >
                  <p className="mt-0 mb-2 text-label">
                    {groupLabels[label].title}
                  </p>
                  <Accordion
                    animate
                    key={`${manifest.id}-${label}`}
                    items={grants.map((grant) =>
                      scopeItem(grant, label === "removed"),
                    )}
                  />
                </section>
              ),
          )}
        </section>
      )}
      {updating ? (
        <p className="mt-0 mb-4 text-body-sm text-muted" role="note">
          {intl.formatMessage(messages.pluginsReviewBeyondUpdate)}
        </p>
      ) : (
        <Accordion
          animate
          key={`computer-${manifest.id}`}
          items={[
            {
              value: "computer-access",
              title: (
                <span className="flex items-start gap-3 text-left text-body-sm">
                  <MonitorIcon
                    size={20}
                    className="shrink-0 text-muted"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block font-medium">
                      {intl.formatMessage(
                        messages.pluginsReviewComputerAccessTitle,
                      )}
                    </span>
                    <span className="block text-muted">
                      {intl.formatMessage(
                        messages.pluginsReviewComputerAccessHint,
                      )}
                    </span>
                  </span>
                </span>
              ),
              content: (
                <section
                  aria-label={intl.formatMessage(messages.pluginsReviewSafety)}
                  className="max-w-prose pl-8 text-body"
                >
                  <h4 className="mb-2 mt-0 text-label">
                    {intl.formatMessage(messages.pluginsReviewBeyondTitle)}
                  </h4>
                  <p className="m-0">
                    {intl.formatMessage(messages.pluginsReviewNotSandboxed)}
                  </p>
                  <p className="mb-0 mt-3 text-muted">
                    {intl.formatMessage(messages.pluginsReviewDeclarationsNote)}
                  </p>
                </section>
              ),
            },
          ]}
        />
      )}
      {updating
        ? unchangedDetails.length > 0 && (
            <Button
              ref={unchangedTrigger}
              variant="link"
              size="inline"
              onClick={onShowUnchanged}
            >
              {intl.formatMessage(messages.pluginsReviewViewUnchanged)}
            </Button>
          )
        : allDeclarations}
    </section>
  );
}
