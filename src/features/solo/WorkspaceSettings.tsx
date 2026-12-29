import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { RelaySession } from "../relay/session";
import { WorkspaceNameConflict } from "../relay/sidebar-edits";
import type { Lineup } from "../channel-templates/model";
import { useChannelTemplates } from "../channel-templates/local";
import { useTemplateAgents } from "../channel-templates/useTemplateAgents";
import { TemplateAgentsStatus } from "../channel-templates/TemplateAgentsStatus";
import { emptyLineup, parseLineup } from "../channel-templates/model";
import { Button } from "../../shared/design-system/ui/Button";
import type { Dialog } from "../../shared/design-system/ui/Dialog";
import { Select } from "../../shared/design-system/ui/Select";
import { Input } from "../../shared/design-system/ui/Input";
import { Field } from "../../shared/design-system/ui/Field";
import { readView, writeView } from "../../shared/view-state";
import {
  emptyWorkspace,
  readWorkspace,
  projectTemplateId,
  projectDefault,
  projectTemplate,
  workspaceCanvas,
  type Workspace,
  appliedTemplate,
} from "./workspace";
import { useLifetime } from "./Lifetime";
import {
  ChatInstructions,
  ChatSettingsDialog,
  instructionsCanvas,
} from "./ChatSettingsDialog";
import { ChannelDurationField } from "../../bundled/channels/ChannelDurationField";
import { SidebarSectionEmojiInput } from "../../bundled/channels/SidebarSectionEmojiInput";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    nameInvalid: {
      id: "solo.workspaceSettings.nameInvalid",
      defaultMessage: "Use a workspace name of 1–256 characters.",
    },
    defaultsUnavailable: {
      id: "solo.workspaceSettings.defaultsUnavailable",
      defaultMessage: "Workspace defaults are unavailable.",
    },
    changedWhileOpen: {
      id: "solo.workspaceSettings.changedWhileOpen",
      defaultMessage:
        "Saved settings changed while this draft was open. Your draft is kept; copy it before reloading.",
    },
    draftNotCleared: {
      id: "solo.workspaceSettings.draftNotCleared",
      defaultMessage:
        "Saved settings loaded, but the old draft couldn’t be cleared on this device.",
    },
    savedNotLoaded: {
      id: "solo.workspaceSettings.savedNotLoaded",
      defaultMessage:
        "Chat name and lifetime saved. Workspace and Canvas were not loaded; retry settings to review them.",
    },
    savedUnsaved: {
      id: "solo.workspaceSettings.savedUnsaved",
      defaultMessage:
        "Chat name and lifetime saved. Workspace and Canvas still have unsaved changes.",
    },
    reloadFirst: {
      id: "solo.workspaceSettings.reloadFirst",
      defaultMessage: "Reload chat details before saving name or lifetime.",
    },
    draftNotSaved: {
      id: "solo.workspaceSettings.draftNotSaved",
      defaultMessage:
        "Your draft couldn’t be saved on this device. No new changes were sent.",
    },
    nameNotRetained: {
      id: "solo.workspaceSettings.nameNotRetained",
      defaultMessage:
        "The confirmed workspace name couldn’t be retained on this device. Keep this dialog open to retry.",
    },
    revisionNotSaved: {
      id: "solo.workspaceSettings.revisionNotSaved",
      defaultMessage:
        "The confirmed Canvas revision couldn’t be saved on this device. Name and lifetime were not sent; keep this dialog open to retry.",
    },
    projectDraftNotCleared: {
      id: "solo.workspaceSettings.projectDraftNotCleared",
      defaultMessage:
        "Workspace defaults are confirmed, but the saved draft couldn’t be cleared on this device.",
    },
    chatDraftNotCleared: {
      id: "solo.workspaceSettings.chatDraftNotCleared",
      defaultMessage:
        "Changes are confirmed, but the saved draft couldn’t be cleared on this device. Retry to finish without resending confirmed changes.",
    },
    saveError: {
      id: "solo.workspaceSettings.saveError",
      defaultMessage:
        "{nameSaved, select, true {Workspace name saved. } other {}}{canvasSaved, select, true {Workspace and Canvas saved. } other {}}{reason}",
    },
    title: {
      id: "solo.workspaceSettings.title",
      defaultMessage: "Workspace settings",
    },
    checkStatus: {
      id: "solo.workspaceSettings.checkStatus",
      defaultMessage: "Check save status",
    },
    saveChanges: {
      id: "solo.workspaceSettings.saveChanges",
      defaultMessage: "Save changes",
    },
    workspaceName: {
      id: "solo.workspaceSettings.workspaceName",
      defaultMessage: "Workspace name",
    },
    chatName: {
      id: "solo.workspaceSettings.chatName",
      defaultMessage: "Chat name",
    },
    template: {
      id: "solo.workspaceSettings.template",
      defaultMessage: "Start from a template",
    },
    custom: {
      id: "solo.workspaceSettings.customSettings",
      defaultMessage: "Custom settings",
    },
    templateNote: {
      id: "solo.workspaceSettings.templateNote",
      defaultMessage:
        "The selected template’s agents and teams are also included in new chats.",
    },
    discard: {
      id: "solo.workspaceSettings.discard",
      defaultMessage: "Discard draft and reload saved settings",
    },
    review: {
      id: "solo.workspaceSettings.review",
      defaultMessage: "Review saved settings",
    },
    retry: {
      id: "solo.workspaceSettings.retry",
      defaultMessage: "Retry settings",
    },
    unavailable: {
      id: "solo.workspaceSettings.unavailable",
      defaultMessage: "Workspace and Canvas are unavailable.",
    },
    lifetime: {
      id: "solo.workspaceSettings.lifetime",
      defaultMessage: "Lifetime",
    },
    loadingDetails: {
      id: "solo.workspaceSettings.loadingDetails",
      defaultMessage: "Loading chat details…",
    },
    onlyEditable: {
      id: "solo.workspaceSettings.onlyEditable",
      defaultMessage:
        "Only a chat you can edit can change its name or lifetime.",
    },
    finishChange: {
      id: "solo.workspaceSettings.finishChange",
      defaultMessage:
        "Finish the existing channel details change before editing the chat name or lifetime.",
    },
    reloadDetails: {
      id: "solo.workspaceSettings.reloadDetails",
      defaultMessage: "Reload chat details",
    },
    loadingSettings: {
      id: "solo.workspaceSettings.loading",
      defaultMessage: "Loading settings…",
    },
  }),
);

type Target =
  | { kind: "project"; id: string; name: string; icon?: string | undefined }
  | { kind: "chat"; id: string; name: string };
class CanvasSettingsError extends Error {}

export function WorkspaceSettings({
  session,
  scope,
  target,
  close,
  signal,
  finalFocus,
}: {
  session: RelaySession;
  scope: string;
  target: Target;
  close(): void;
  signal?: AbortSignal | undefined;
  finalFocus?: ComponentProps<typeof Dialog>["finalFocus"];
}) {
  const [workspace, setWorkspace] = useState<Workspace>(emptyWorkspace);
  const [raw, setRaw] = useState<string>();
  const [base, setBase] = useState<string>();
  const [recipeId, setRecipeId] = useState("");
  const [savedLineup, setLineup] = useState<Lineup>(emptyLineup);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loadingCanvas, setLoadingCanvas] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [canvasError, setCanvasError] = useState(false);
  const [reloadConfirmed, setReloadConfirmed] = useState(false);
  // Untouched until a choice here; until then the list shows the applied one.
  const [selectedTemplate, setSelectedTemplate] = useState<string>();
  const [appliedTemplateId] = useState(() =>
    target.kind === "project"
      ? appliedTemplate.read(session.scope, target.id)
      : "",
  );
  const templates = useChannelTemplates();
  const chosen = templates.find(({ id }) => id === selectedTemplate);
  const templateSetup = useTemplateAgents(session, chosen);
  // A chosen channel template replaces the saved agents with its own here.
  const lineup: Lineup = chosen
    ? { teamIds: [], agents: templateSetup.agents, canvas: savedLineup.canvas }
    : savedLineup;
  const [projectName, setProjectName] = useState(target.name);
  const [nameConflict, setNameConflict] = useState(false);
  const confirmedName = useRef(target.name);
  const renamedName = useRef<string | undefined>(undefined);
  const keptName = useRef(target.name);
  const initialIcon = target.kind === "project" ? (target.icon ?? "") : "";
  const [icon, setIcon] = useState(initialIcon);
  const confirmedIcon = useRef(initialIcon);
  const keptIcon = useRef(initialIcon);
  const nextName = projectName.trim();
  const nameChanged =
    target.kind === "project" && nextName !== confirmedName.current;
  const iconChanged =
    target.kind === "project" && icon !== confirmedIcon.current;
  const nameError =
    target.kind === "project" && (!nextName || nextName.length > 256)
      ? activeIntl().formatMessage(copy.nameInvalid)
      : undefined;
  const alive = useRef(true);
  const inFlight = useRef(false);
  const confirmedCanvas = useRef("");
  const confirmedWorkspace = useRef("");
  const historical = useRef<{ canvas: string; workspace: string }>(undefined);
  // What reopening would show: the saved settings, or this device's kept draft.
  const kept = useRef("");
  const snapshot = (canvas: string | undefined, { agents, teamIds }: Lineup) =>
    JSON.stringify([canvas, agents, teamIds]);
  const canvasAvailable =
    target.kind === "project" || !!session.canvas?.available;
  const lifetime = useLifetime({
    session,
    id: target.id,
    signal,
    enabled: target.kind === "chat" && !!session.channelDetails?.available,
  });
  const active = () => alive.current && !signal?.aborted;
  // Persisted draft keys predate Solo; a chat's draft keeps its old prefix.
  const key = `solo:workspace-draft:${target.kind}:${target.id}`;
  const adopt = (canvas: string) => {
    try {
      const value = readWorkspace(canvas);
      setWorkspace(value);
      setRaw(undefined);
      const normalized = instructionsCanvas(value, undefined);
      historical.current =
        normalized === undefined
          ? { canvas, workspace: JSON.stringify(value) }
          : undefined;
      // Dirty tracking follows the form's normalized legacy instructions.
      return normalized ?? JSON.stringify(value);
    } catch {
      setRaw(canvas);
      return canvas;
    }
  };
  const load = async (replace = false) => {
    if (inFlight.current || !canvasAvailable || !active()) return;
    inFlight.current = true;
    setLoadingCanvas(true);
    setError("");
    setCanvasError(false);
    try {
      let content = "",
        revision: string | undefined,
        defaults = emptyLineup();
      if (target.kind === "project") {
        await session.channelKit.refresh();
        if (!active()) return;
        const kit = session.channelKit.snapshot();
        if (kit.status !== "ready")
          throw new Error(
            kit.error ?? activeIntl().formatMessage(copy.defaultsUnavailable),
          );
        await session.sidebarPreferences.refresh();
        if (!active()) return;
        const groups = session.sidebarPreferences.snapshot().data;
        const group = groups?.sections.find(({ id }) => id === target.id);
        if (group) {
          confirmedName.current = group.name;
          confirmedIcon.current = group.icon ?? "";
        }
        const id = await projectTemplateId(target.id);
        if (!active()) return;
        // Tombstones still own the revision even though they supply no defaults.
        const entry = kit.entries.find(
          (entry) =>
            entry.record.value.type === "template" &&
            entry.record.value.id === id,
        );
        const template = projectDefault(
          kit.entries,
          id,
          groups?.legacyTemplates?.[target.id],
        );
        setRecipeId(id);
        defaults = template ?? emptyLineup();
        setLineup(defaults);
        content = template?.canvas ?? "";
        revision = entry?.eventId;
      } else {
        const head = await session.canvas.read(target.id);
        if (!active()) return;
        content = head?.content ?? "";
        revision = head?.id;
      }
      confirmedCanvas.current = content;
      try {
        confirmedWorkspace.current = snapshot(
          workspaceCanvas(readWorkspace(content)),
          defaults,
        );
      } catch {
        confirmedWorkspace.current = snapshot(content, defaults);
      }
      if (target.kind === "project") {
        setProjectName(confirmedName.current);
        keptName.current = confirmedName.current;
        setIcon(confirmedIcon.current);
        keptIcon.current = confirmedIcon.current;
        setNameConflict(false);
      }
      const saved = replace ? null : readView<unknown>(scope, key, null);
      let adopted = content;
      if (
        saved &&
        typeof saved === "object" &&
        "canvas" in saved &&
        typeof saved.canvas === "string" &&
        "base" in saved &&
        (saved.base === null || typeof saved.base === "string")
      ) {
        if (target.kind === "project" && "lineup" in saved) {
          defaults = parseLineup(saved.lineup);
          setLineup(defaults);
        }
        if (
          target.kind === "project" &&
          "icon" in saved &&
          typeof saved.icon === "string" &&
          "iconBase" in saved &&
          saved.icon !== saved.iconBase
        ) {
          setIcon(saved.icon);
          keptIcon.current = saved.icon;
        }
        if (
          target.kind === "project" &&
          "name" in saved &&
          typeof saved.name === "string"
        ) {
          const nameBase =
            "nameBase" in saved && typeof saved.nameBase === "string"
              ? saved.nameBase
              : undefined;
          // An unchanged draft name must not undo a rename made elsewhere.
          if (saved.name.trim() !== nameBase) {
            setProjectName(saved.name);
            keptName.current = saved.name;
            if (
              saved.name.trim() !== confirmedName.current &&
              nameBase !== confirmedName.current
            ) {
              setNameConflict(true);
              setError(new WorkspaceNameConflict().message);
              setCanvasError(true);
            }
          }
        }
        adopted = adopt(saved.canvas);
        setBase(saved.base ?? undefined);
        if ((saved.base ?? undefined) !== revision) {
          setError(activeIntl().formatMessage(copy.changedWhileOpen));
          setCanvasError(true);
        }
      } else {
        adopted = adopt(content);
        setBase(revision);
      }
      kept.current = snapshot(adopted, defaults);
      setLoaded(true);
      setReloadConfirmed(false);
      if (replace && !writeView(scope, key, null))
        throw new CanvasSettingsError(
          activeIntl().formatMessage(copy.draftNotCleared),
        );
    } catch (reason) {
      if (alive.current) {
        setError(reason instanceof Error ? reason.message : String(reason));
        setCanvasError(true);
      }
    } finally {
      inFlight.current = false;
      if (alive.current) setLoadingCanvas(false);
    }
  };
  // The dialog is keyed by destination; live reads must not rebase a draft.
  // biome-ignore lint/correctness/useExhaustiveDependencies: load runs once for this keyed dialog.
  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, []);
  // Preserve an unchanged historical header when its replacement would not fit.
  const rawCanvas =
    raw ??
    (JSON.stringify(workspace) === historical.current?.workspace
      ? historical.current.canvas
      : undefined);
  const draftCanvas =
    instructionsCanvas(workspace, raw) ?? JSON.stringify(workspace);
  const save = async () => {
    if (!active() || inFlight.current || nameConflict) return;
    inFlight.current = true;
    setBusy(true);
    setError("");
    setStatus("");
    let canvasConfirmed = false;
    let nameConfirmed =
      target.kind === "project" &&
      !nameChanged &&
      confirmedName.current === renamedName.current;
    try {
      if (lifetime.checkOnly) {
        // Checking an uncertain details write never publishes pending Canvas edits.
        await lifetime.run("check");
        if (!active()) return;
        if (canvasAvailable && !loaded) {
          setStatus(activeIntl().formatMessage(copy.savedNotLoaded));
          return;
        }
        if (
          loaded &&
          instructionsCanvas(workspace, rawCanvas) !== confirmedCanvas.current
        ) {
          setStatus(activeIntl().formatMessage(copy.savedUnsaved));
          return;
        }
      } else {
        // Validate both drafts before admitting either publication.
        const canvas = loaded
          ? rawCanvas === undefined
            ? workspaceCanvas(workspace)
            : workspaceCanvas({ folders: [], canvas: rawCanvas })
          : undefined;
        if (nameError) throw new Error(nameError);
        const template =
          target.kind === "project" &&
          canvas !== undefined &&
          snapshot(canvas, lineup) !== confirmedWorkspace.current
            ? projectTemplate(session.scope, recipeId, nextName, {
                ...lineup,
                canvas,
              })
            : undefined;
        if (lifetime.changed && lifetime.blocked)
          throw new Error(
            lifetime.invalid || activeIntl().formatMessage(copy.reloadFirst),
          );
        if (
          canvas !== undefined &&
          !writeView(scope, key, {
            canvas,
            base: base ?? null,
            lineup,
            ...(target.kind === "project"
              ? {
                  name: projectName,
                  nameBase: confirmedName.current,
                  icon,
                  iconBase: confirmedIcon.current,
                }
              : {}),
          })
        )
          throw new CanvasSettingsError(
            activeIntl().formatMessage(copy.draftNotSaved),
          );
        if (canvas !== undefined) kept.current = snapshot(draftCanvas, lineup);
        if (target.kind === "project") {
          keptName.current = projectName;
          keptIcon.current = icon;
        }
        if (nameChanged || iconChanged) {
          await session.sidebarPreferences.renameSection(
            target.id,
            {
              ...(nameChanged ? { name: nextName } : {}),
              ...(iconChanged ? { icon: icon || null } : {}),
            },
            nameChanged ? confirmedName.current : undefined,
          );
          confirmedName.current = nextName;
          confirmedIcon.current = icon;
          if (nameChanged) {
            renamedName.current = nextName;
            nameConfirmed = true;
          }
          if (
            !writeView(scope, key, {
              canvas,
              base: base ?? null,
              lineup,
              name: nextName,
              nameBase: nextName,
              icon,
              iconBase: icon,
            })
          )
            throw new CanvasSettingsError(
              activeIntl().formatMessage(copy.nameNotRetained),
            );
        }
        if (!active()) return;
        if (canvas !== undefined) {
          if (template) {
            try {
              const id = await session.channelKit.save(template, base);
              confirmedWorkspace.current = snapshot(canvas, lineup);
              setBase(id);
            } catch (reason) {
              throw new CanvasSettingsError(
                reason instanceof Error ? reason.message : String(reason),
              );
            }
          } else if (
            target.kind === "chat" &&
            canvas !== confirmedCanvas.current
          ) {
            const selected = await session.canvas
              .save(target.id, canvas, base)
              .catch((reason) => {
                throw new CanvasSettingsError(
                  reason instanceof Error ? reason.message : String(reason),
                );
              });
            confirmedCanvas.current = selected.content;
            setBase(selected.id);
            canvasConfirmed = true;
            if (
              !writeView(scope, key, {
                canvas: selected.content,
                base: selected.id,
                lineup,
              })
            )
              throw new CanvasSettingsError(
                activeIntl().formatMessage(copy.revisionNotSaved),
              );
          }
        }
        // Canvas operations remain session-owned; the visit fences only later admission.
        if (!active()) return;
        if (lifetime.changed) await lifetime.run("save");
      }
      if (!active()) return;
      if (loaded && !writeView(scope, key, null))
        throw new CanvasSettingsError(
          target.kind === "project"
            ? activeIntl().formatMessage(copy.projectDraftNotCleared)
            : activeIntl().formatMessage(copy.chatDraftNotCleared),
        );
      if (target.kind === "project" && selectedTemplate !== undefined)
        appliedTemplate.write(session.scope, target.id, selectedTemplate);
      close();
    } catch (reason) {
      if (active()) {
        setError(
          activeIntl().formatMessage(copy.saveError, {
            nameSaved: String(nameConfirmed),
            canvasSaved: String(canvasConfirmed),
            reason: reason instanceof Error ? reason.message : String(reason),
          }),
        );
        const conflictedName = reason instanceof WorkspaceNameConflict;
        if (conflictedName) setNameConflict(true);
        setCanvasError(reason instanceof CanvasSettingsError || conflictedName);
      }
    } finally {
      inFlight.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return (
    <ChatSettingsDialog
      finalFocus={finalFocus}
      close={close}
      dirty={
        // An uncertain details save stays with its owner and reopens to be checked.
        (lifetime.changed && !lifetime.checkOnly) ||
        (target.kind === "project" &&
          (projectName !== keptName.current || icon !== keptIcon.current)) ||
        (loaded && snapshot(draftCanvas, lineup) !== kept.current)
      }
      busy={busy || lifetime.busy}
      title={
        target.kind === "project"
          ? activeIntl().formatMessage(copy.title)
          : undefined
      }
      saveLabel={
        lifetime.checkOnly
          ? activeIntl().formatMessage(copy.checkStatus)
          : activeIntl().formatMessage(copy.saveChanges)
      }
      saveLoading={busy || lifetime.busy || loadingCanvas}
      saveDisabled={
        loadingCanvas ||
        templateSetup.pending ||
        !!signal?.aborted ||
        (!loaded && !lifetime.eligible) ||
        !!nameError ||
        nameConflict ||
        ((nameChanged || iconChanged) &&
          !session.sidebarPreferences.sectionRenameWritable) ||
        (lifetime.available &&
          !lifetime.checkOnly &&
          (lifetime.changed || !loaded || lifetime.unrelatedAttempt) &&
          (lifetime.blocked || !!lifetime.invalid))
      }
      onSave={() => void save()}
    >
      {target.kind === "project" && (
        <Field
          label={activeIntl().formatMessage(copy.workspaceName)}
          error={nameError}
        >
          <SidebarSectionEmojiInput
            session={session}
            scope={scope}
            icon={icon}
            onIconChange={setIcon}
            disabled={
              busy ||
              !loaded ||
              !session.sidebarPreferences.sectionRenameWritable
            }
          >
            <Input
              value={projectName}
              maxLength={256}
              disabled={
                busy ||
                !loaded ||
                !session.sidebarPreferences.sectionRenameWritable
              }
              onChange={(event) => setProjectName(event.target.value)}
            />
          </SidebarSectionEmojiInput>
        </Field>
      )}
      {lifetime.available && lifetime.base && (
        <Field
          label={activeIntl().formatMessage(copy.chatName)}
          error={lifetime.nameError}
        >
          <Input
            value={lifetime.name}
            placeholder={lifetime.base.name}
            disabled={busy || lifetime.busy || lifetime.blocked}
            onChange={(event) => lifetime.changeName(event.target.value)}
          />
        </Field>
      )}
      {loaded && (
        <>
          {target.kind === "project" && templates.length > 0 && (
            <Select
              label={activeIntl().formatMessage(copy.template)}
              variant="field"
              value={
                selectedTemplate ??
                (templates.some(({ id }) => id === appliedTemplateId)
                  ? appliedTemplateId
                  : "")
              }
              groups={[
                {
                  label: "",
                  options: [
                    {
                      value: "",
                      label: activeIntl().formatMessage(copy.custom),
                    },
                    ...templates.map((template) => ({
                      value: template.id,
                      label: template.name,
                    })),
                  ],
                },
              ]}
              onValueChange={(id) => {
                const template = templates.find(
                  (template) => template.id === id,
                );
                if (template) adopt(template.canvas);
                if (!id) setLineup(emptyLineup());
                setSelectedTemplate(id);
              }}
            />
          )}
          <TemplateAgentsStatus setup={templateSetup} />
          <ChatInstructions
            workspace={workspace}
            onWorkspaceChange={setWorkspace}
            raw={raw}
            onRawChange={setRaw}
            instructionScope={target.kind === "project" ? "workspace" : "chat"}
          />
          {target.kind === "project" &&
            (lineup.agents.length > 0 || lineup.teamIds.length > 0) && (
              <p className="text-secondary">
                {activeIntl().formatMessage(copy.templateNote)}
              </p>
            )}
          {canvasError && (
            <Button
              variant="ghost"
              onClick={() => {
                if (reloadConfirmed) void load(true);
                else setReloadConfirmed(true);
              }}
            >
              {reloadConfirmed
                ? activeIntl().formatMessage(copy.discard)
                : activeIntl().formatMessage(copy.review)}
            </Button>
          )}
        </>
      )}
      {canvasAvailable && !loaded && !loadingCanvas && (
        <Button onClick={() => void load()}>
          {activeIntl().formatMessage(copy.retry)}
        </Button>
      )}
      {!canvasAvailable && (
        <p role="status">{activeIntl().formatMessage(copy.unavailable)}</p>
      )}
      {lifetime.available && (
        <>
          {lifetime.base ? (
            <ChannelDurationField
              label={activeIntl().formatMessage(copy.lifetime)}
              temporary={lifetime.ttl !== undefined}
              ttlSeconds={lifetime.temporaryTtl}
              disabled={busy || lifetime.busy || lifetime.blocked}
              error={lifetime.lifetimeError}
              onChange={lifetime.change}
            />
          ) : (
            !lifetime.error && (
              <p role="status">
                {activeIntl().formatMessage(copy.loadingDetails)}
              </p>
            )
          )}
          {lifetime.base && !lifetime.eligible && (
            <p role="status">{activeIntl().formatMessage(copy.onlyEditable)}</p>
          )}
          {lifetime.unrelatedAttempt && (
            <p role="status">{activeIntl().formatMessage(copy.finishChange)}</p>
          )}
          {lifetime.error && !error.includes(lifetime.error) && (
            <p role="alert">{lifetime.error}</p>
          )}
          {lifetime.error && !lifetime.checkOnly && (
            <Button
              disabled={busy || lifetime.busy || !!signal?.aborted}
              onClick={() =>
                void lifetime
                  .run("reload")
                  .then(() => {
                    if (!canvasError) setError("");
                  })
                  .catch(() => {})
              }
            >
              {activeIntl().formatMessage(copy.reloadDetails)}
            </Button>
          )}
        </>
      )}
      {status && <p role="status">{status}</p>}
      {error && <p role="alert">{error}</p>}
      {canvasAvailable && loadingCanvas && !loaded && (
        <p role="status">{activeIntl().formatMessage(copy.loadingSettings)}</p>
      )}
    </ChatSettingsDialog>
  );
}
