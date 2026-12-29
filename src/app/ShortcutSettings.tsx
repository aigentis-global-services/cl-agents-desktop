import { SettingsGroup } from "../shared/design-system/ui/SettingsGroup";
import { IconButton } from "../shared/design-system/ui/IconButton";
import { PencilSimpleIcon, XIcon } from "../shared/design-system/icons";
import { PreferenceRow } from "../shared/design-system/ui/PreferenceRow";
import { SwitchPreferenceRow } from "../shared/design-system/ui/SwitchPreferenceRow";
import { Header, InlineHeader } from "../shared/design-system/ui/Header";
import {
  Fragment,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { isTauri } from "@tauri-apps/api/core";
import { Button } from "../shared/design-system/ui/Button";
import { useActiveLocale } from "../i18n/locale";
import {
  sameBinding,
  type KeyBinding,
  type NormalizedShortcut,
} from "../features/shortcuts/bindings";
import { formatBinding, isApplePlatform } from "../features/shortcuts/format";
import {
  composerFormats,
  formatBindings,
  linkBindings,
} from "../features/messages/composer-dom";
import { KeyCombo } from "../features/shortcuts/KeyCombo";
import {
  KeyCaptureControl,
  type CapturedChord,
} from "../features/shortcuts/KeyCaptureControl";
import type { ShortcutBindings } from "../features/shortcuts/preferences";
import type { ShortcutsService } from "../features/shortcuts/service";
import {
  sendKeyPreference,
  useSendWithModEnterPreference,
} from "../features/messages/send-key-preference";
import type { PluginManager } from "../plugins/manager";
import { ownerName } from "../plugins/owner";
import { editKeyPreference } from "../features/messages/edit-key-preference";
import { defineMessages } from "react-intl";
import { activeIntl } from "../i18n/intl";
import { plain } from "../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsShortcutsEditorLink: {
      id: "settings.shortcuts.editorLink",
      defaultMessage: "Add or edit link",
    },
    settingsShortcutsEditorUndo: {
      id: "settings.shortcuts.editorUndo",
      defaultMessage: "Undo",
    },
    settingsShortcutsEditorRedo: {
      id: "settings.shortcuts.editorRedo",
      defaultMessage: "Redo",
    },
    settingsShortcutsEditorSend: {
      id: "settings.shortcuts.editorSend",
      defaultMessage: "Send message",
    },
    settingsShortcutsEditorNewLine: {
      id: "settings.shortcuts.editorNewLine",
      defaultMessage: "New line",
    },
    settingsShortcutsEditorOwner: {
      id: "settings.shortcuts.editorOwner",
      defaultMessage: "Message formatting",
    },
    settingsShortcutsEditorDescription: {
      id: "settings.shortcuts.editorDescription",
      defaultMessage:
        "Built into the message editor. These work while you type and can't be changed.",
    },
    settingsShortcutsOr: { id: "settings.shortcuts.or", defaultMessage: "or" },
    settingsShortcutsRefuseDead: {
      id: "settings.shortcuts.refuseDead",
      defaultMessage: "That key can’t be used for a shortcut. Try another.",
    },
    settingsShortcutsRefusePrimary: {
      id: "settings.shortcuts.refusePrimary",
      defaultMessage:
        "The Windows/Command key isn’t used for shortcuts on this device. Try Control or Alt.",
    },
    settingsShortcutsRefuseModifier: {
      id: "settings.shortcuts.refuseModifier",
      defaultMessage:
        "Include {keys, select, appleLocal {Command, Control or Option} apple {Command or Option} other {Control or Alt}} so ordinary typing keeps working.",
    },
    settingsShortcutsRefuseDigits: {
      id: "settings.shortcuts.refuseDigits",
      defaultMessage: "{chord} to 9 open search results. Try another.",
    },
    settingsShortcutsRefuseClipboard: {
      id: "settings.shortcuts.refuseClipboard",
      defaultMessage:
        "{chord} is reserved for copy, cut, paste and select all. Try another.",
    },
    settingsShortcutsRefuseReserved: {
      id: "settings.shortcuts.refuseReserved",
      defaultMessage: "{chord} is reserved by Colmenis. Try another.",
    },
    settingsShortcutsRefuseConflict: {
      id: "settings.shortcuts.refuseConflict",
      defaultMessage: "{chord} is already used by {title} ({owner}).",
    },
    settingsShortcutsSavedEditorWins: {
      id: "settings.shortcuts.savedEditorWins",
      defaultMessage:
        "Saved. The message editor handles {chord} itself while you are typing, so it wins there.",
    },
    settingsShortcutsTitle: {
      id: "settings.shortcuts.title",
      defaultMessage: "Shortcuts",
    },
    settingsShortcutsSendingTitle: {
      id: "settings.shortcuts.sendingTitle",
      defaultMessage: "Sending messages",
    },
    settingsShortcutsSendWith: {
      id: "settings.shortcuts.sendWith",
      defaultMessage: "Send with {chord}",
    },
    settingsShortcutsSendDescription: {
      id: "settings.shortcuts.sendDescription",
      defaultMessage: "Enter adds a new line. {chord} sends your message.",
    },
    settingsShortcutsEditingTitle: {
      id: "settings.shortcuts.editingTitle",
      defaultMessage: "Editing messages",
    },
    settingsShortcutsEditLast: {
      id: "settings.shortcuts.editLast",
      defaultMessage: "Edit last message with Up Arrow",
    },
    settingsShortcutsEditLastDescription: {
      id: "settings.shortcuts.editLastDescription",
      defaultMessage:
        "When the composer is empty, Up Arrow edits your most recent editable message instead of selecting messages.",
    },
    settingsShortcutsNone: {
      id: "settings.shortcuts.none",
      defaultMessage: "No shortcuts are available yet.",
    },
    settingsShortcutsResetAll: {
      id: "settings.shortcuts.resetAll",
      defaultMessage: "Reset all shortcuts",
    },
    settingsShortcutsRetryShortcuts: {
      id: "settings.shortcuts.retryShortcuts",
      defaultMessage: "Retry saving shortcuts",
    },
    settingsShortcutsRetry: {
      id: "settings.shortcuts.retry",
      defaultMessage: "Retry saving",
    },
    settingsShortcutsReservedBy: {
      id: "settings.shortcuts.reservedBy",
      defaultMessage: "Reserved by Colmenis",
    },
    settingsShortcutsModified: {
      id: "settings.shortcuts.modified",
      defaultMessage: "Modified",
    },
    settingsShortcutsAlsoUsedBy: {
      id: "settings.shortcuts.alsoUsedBy",
      defaultMessage: "Also used by {others}",
    },
    settingsShortcutsNewFor: {
      id: "settings.shortcuts.newFor",
      defaultMessage: "New shortcut for {title}",
    },
    settingsShortcutsCancel: {
      id: "settings.shortcuts.cancel",
      defaultMessage: "Cancel",
    },
    settingsShortcutsChange: {
      id: "settings.shortcuts.change",
      defaultMessage: "Change shortcut",
    },
    settingsShortcutsCancelChanging: {
      id: "settings.shortcuts.cancelChanging",
      defaultMessage: "Cancel changing {title}",
    },
    settingsShortcutsChangeFor: {
      id: "settings.shortcuts.changeFor",
      defaultMessage: "Change shortcut for {title}",
    },
    settingsShortcutsResetFor: {
      id: "settings.shortcuts.resetFor",
      defaultMessage: "Reset shortcut for {title}",
    },
    settingsShortcutsReset: {
      id: "settings.shortcuts.reset",
      defaultMessage: "Reset",
    },
  }),
);

type Row = Readonly<{
  key: string;
  title: string;
  owner: string;
  /** Owner-defined presentation order within the Settings category. */
  order: number;
  /** Native close/quit defaults are reserved, not user-rebindable. */
  readOnly: boolean;
  /** Matched by its own field, which accepts Control alone on Apple platforms. */
  local: boolean;
  defaults: readonly KeyBinding[];
  override: KeyBinding | undefined;
  effective: readonly KeyBinding[];
}>;
type Group = Readonly<{
  id: string;
  label: string;
  /** Stable owner identity for equal display labels. */
  sortKey: string;
  /** Said once under the heading; its read-only rows then need no note each. */
  description?: string;
  rows: readonly Row[];
}>;
type Notice = Readonly<{
  key: string;
  tone: "error" | "warning";
  message: string;
}>;

/** The message editor's own keys, shown read-only: it handles them before any shortcut. */
const editorRows = (sendWithModEnter: boolean): readonly Row[] => {
  const intl = activeIntl();
  return [
    ...composerFormats.map((format) => ({
      id: format.label,
      title: format.label,
      bindings: formatBindings(format),
    })),
    {
      id: "Add or edit link",
      title: intl.formatMessage(messages.settingsShortcutsEditorLink),
      bindings: linkBindings,
    },
    {
      id: "Undo",
      title: intl.formatMessage(messages.settingsShortcutsEditorUndo),
      bindings: [{ key: "z", mod: true }],
    },
    {
      id: "Redo",
      title: intl.formatMessage(messages.settingsShortcutsEditorRedo),
      bindings: [
        { key: "z", mod: true, shift: true },
        { key: "y", mod: true },
      ],
    },
    {
      id: "Send message",
      title: intl.formatMessage(messages.settingsShortcutsEditorSend),
      bindings: [
        sendWithModEnter ? { key: "Enter", mod: true } : { key: "Enter" },
      ],
    },
    {
      id: "New line",
      title: intl.formatMessage(messages.settingsShortcutsEditorNewLine),
      bindings: sendWithModEnter
        ? [{ key: "Enter" }, { key: "Enter", shift: true }]
        : [{ key: "Enter", shift: true }],
    },
  ].map(({ id, title, bindings }, order) => ({
    key: `editor:${id}`,
    title,
    owner: intl.formatMessage(messages.settingsShortcutsEditorOwner),
    order,
    readOnly: true,
    local: false,
    defaults: bindings,
    override: undefined,
    effective: bindings,
  }));
};
const EDITOR_FORMAT_CHORDS = editorRows(false).flatMap((row) => row.effective);

/** Chords the message editor handles locally before the window dispatcher: undo/redo and line/document jumps. */
const EDITOR_CHORDS: readonly KeyBinding[] = [
  { key: "z", mod: true },
  { key: "z", mod: true, shift: true },
  { key: "y", mod: true },
  { key: "y", mod: true, shift: true },
  { key: "Home", mod: true },
  { key: "Home", mod: true, shift: true },
  { key: "End", mod: true },
  { key: "End", mod: true, shift: true },
];
/** Copy, paste, cut and select all: a matching shortcut would preventDefault them everywhere. */
const CLIPBOARD_CHORDS: readonly KeyBinding[] = [
  { key: "c", mod: true },
  { key: "v", mod: true },
  { key: "v", mod: true, shift: true },
  { key: "x", mod: true },
  { key: "a", mod: true },
];
/** Switch tab, close tab, quit and, on Mac, Settings: the desktop shell owns these, so they stay fixed. */
const DESKTOP_CHORDS: readonly KeyBinding[] = [
  { key: "q", mod: true },
  { key: "w", mod: true },
  { key: "Tab", mod: true },
  { key: "Tab", mod: true, shift: true },
];
/** The Mac menu's Settings… accelerator fires whenever the page doesn't take ⌘,. */
const MAC_MENU_CHORDS: readonly KeyBinding[] = [{ key: ",", mod: true }];
const MAC_DESKTOP_CHORDS = [...DESKTOP_CHORDS, ...MAC_MENU_CHORDS];
// Common shifted pairs. Aliases for one physical key (⌘= and ⌘+) exist so
// the chord works on every layout; the row shows that key once.
const SHIFTED: Readonly<Record<string, string>> = {
  "=": "+",
  "-": "_",
  "\\": "|",
  "/": "?",
  ",": "<",
  ".": ">",
  ";": ":",
  "'": '"',
  "[": "{",
  "]": "}",
  "`": "~",
};
const physicalKey = (key: string) =>
  Object.entries(SHIFTED).find((pair) => pair.includes(key))?.[0];
const sameKeyOnLayout = (a: KeyBinding, b: KeyBinding) =>
  !!a.mod === !!b.mod &&
  !!a.ctrl === !!b.ctrl &&
  !!a.alt === !!b.alt &&
  physicalKey(a.key) !== undefined &&
  physicalKey(a.key) === physicalKey(b.key);
/** The distinct chords to show: each physical key once, in registration order. */
const shownChords = (chords: readonly KeyBinding[]) =>
  chords.filter(
    (chord, index) =>
      !chords
        .slice(0, index)
        .some((earlier) => sameKeyOnLayout(earlier, chord)),
  );
const includes = (chords: readonly KeyBinding[], binding: KeyBinding) =>
  chords.some((chord) => sameBinding(chord, binding));
/** Every owner supplies order; identity and title make ties deterministic. */
const byPresentation = (a: Row, b: Row) =>
  a.order - b.order ||
  a.key.localeCompare(b.key) ||
  a.title.localeCompare(b.title);

/**
 * Every listed shortcut, grouped as Settings shows them: host,
 * then plugins by name, then the editor's read-only keys. `rows` are only the
 * dispatcher's, which are the ones that can conflict or be rebound.
 */
function useShortcutGroups({
  shortcuts,
  bindings,
  plugins,
  desktop = isTauri(),
  apple = isApplePlatform(navigator.platform),
}: {
  shortcuts: ShortcutsService;
  bindings: ShortcutBindings;
  plugins: Pick<PluginManager, "subscribe" | "snapshot">;
  desktop?: boolean;
  apple?: boolean;
}) {
  const intl = activeIntl();
  const host = useSyncExternalStore(
    shortcuts.hostSubscribe,
    shortcuts.hostSnapshot,
  );
  const contributed = useSyncExternalStore(
    shortcuts.subscribe,
    shortcuts.snapshot,
  );
  const { overrides, error } = useSyncExternalStore(
    bindings.subscribe,
    bindings.snapshot,
  );
  const owners = useSyncExternalStore(plugins.subscribe, plugins.snapshot);
  const sendWithModEnter = useSendWithModEnterPreference();

  const row = (
    key: string,
    shortcut: NormalizedShortcut,
    owner: string,
    readOnly = false,
    local = false,
    /** Native chords that keep working beside an override. */
    fixed: readonly KeyBinding[] = [],
  ): Row => {
    const override = overrides[key];
    return {
      key,
      title: shortcut.title,
      owner,
      order: shortcut.order,
      readOnly,
      local,
      defaults: shortcut.binding,
      override,
      effective: override ? [...fixed, override] : shortcut.binding,
    };
  };
  // Group ids are namespaced so a plugin whose manifest id is "colmenis" or "host"
  // cannot share a React key with the host group.
  const groups: Group[] = [
    {
      id: "host",
      label: "Colmenis",
      sortKey: "",
      rows: host.map((shortcut) =>
        row(
          shortcut.id,
          shortcut,
          "Colmenis",
          desktop &&
            shortcut.binding.some((binding) =>
              includes(apple ? MAC_DESKTOP_CHORDS : DESKTOP_CHORDS, binding),
            ),
          shortcut.local,
          desktop && apple
            ? shortcut.binding.filter((binding) =>
                includes(MAC_MENU_CHORDS, binding),
              )
            : [],
        ),
      ),
    },
    ...[...new Set(contributed.map((shortcut) => shortcut.pluginId))]
      .map((pluginId) => {
        const label = ownerName(owners, pluginId);
        return {
          id: `plugin:${pluginId}`,
          label,
          sortKey: pluginId,
          rows: contributed
            .filter((shortcut) => shortcut.pluginId === pluginId)
            .map((shortcut) => row(shortcut.key, shortcut, label)),
        };
      })
      .sort(
        (a, b) =>
          a.label.localeCompare(b.label) || a.sortKey.localeCompare(b.sortKey),
      ),
  ]
    .map((group) => ({
      ...group,
      rows: [...group.rows].sort(byPresentation),
    }))
    .filter((group) => group.rows.length);
  const rows = groups.flatMap((group) => group.rows);
  // Listed after the rows that can conflict: the editor keeps these while typing.
  const shownGroups: Group[] = [
    ...groups,
    {
      id: "editor",
      label: intl.formatMessage(messages.settingsShortcutsEditorOwner),
      sortKey: "editor",
      description: intl.formatMessage(
        messages.settingsShortcutsEditorDescription,
      ),
      rows: editorRows(sendWithModEnter),
    },
  ];
  return { overrides, error, rows, shownGroups };
}

/** A row's distinct chords, "⌘K or ⌘T". */
function ShortcutChords({
  chords,
  apple,
}: {
  chords: readonly KeyBinding[];
  apple: boolean;
}) {
  const intl = activeIntl();
  return (
    <span className="inline-flex flex-wrap items-center gap-1 text-body-sm text-subtle">
      {shownChords(chords).map((binding, index) => (
        <Fragment key={formatBinding(binding, apple).text}>
          {index > 0 && (
            <span>{intl.formatMessage(messages.settingsShortcutsOr)}</span>
          )}
          <KeyCombo binding={binding} apple={apple} />
        </Fragment>
      ))}
    </span>
  );
}

/**
 * Lists every host binding and every active plugin contribution from the live
 * dispatcher registry, so the page cannot drift from what actually fires.
 * Overrides are keyed by the registry's own identity: host id or `pluginId/id`.
 */
export function ShortcutSettings({
  shortcuts,
  bindings,
  plugins,
  apple = isApplePlatform(navigator.platform),
  desktop = isTauri(),
}: {
  shortcuts: ShortcutsService;
  bindings: ShortcutBindings;
  /** Names plugin groups: a host-owned feature's manifest first, then the catalog. */
  plugins: Pick<PluginManager, "subscribe" | "snapshot">;
  apple?: boolean;
  /** Packaged desktop build, where close/quit chords belong to the shell. */
  desktop?: boolean;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const { overrides, error, rows, shownGroups } = useShortcutGroups({
    shortcuts,
    bindings,
    plugins,
    desktop,
    apple,
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const sendChord = apple ? "⌘ Enter" : "Ctrl+Enter";
  // A chord can become shared after capture (a plugin enabled later, a new
  // default in a release). The dispatcher then picks one silently, so each
  // affected row names the others.
  // A field-local row and a global one never compete: the field takes the
  // chord while it has focus and the dispatcher everywhere else.
  const competes = (target: Row, other: Row) =>
    other.key !== target.key && other.local === target.local;
  const sharedWith = (target: Row) =>
    rows.filter(
      (other) =>
        competes(target, other) &&
        other.effective.some((binding) =>
          target.effective.some((current) => sameBinding(current, binding)),
        ),
    );
  const modified = Object.keys(overrides).length > 0;

  const start = (key: string) => {
    setEditing(key);
    setNotice(null);
  };
  const cancel = (key: string) => {
    setEditing((current) => (current === key ? null : current));
    setNotice((current) =>
      current?.key === key && current.tone === "error" ? null : current,
    );
  };
  // Conflicts are decided here, not in the dispatcher: host chords always win
  // there, and plugin ties resolve by sorted key, neither of which is a choice.
  const capture = (
    target: Row,
    { binding, otherPrimary, code }: CapturedChord,
  ) => {
    const chord = formatBinding(binding, apple).text;
    const refuse = (message: string) =>
      setNotice({ key: target.key, tone: "error", message });
    if (binding.key === "Dead" || binding.key === "Unidentified")
      return refuse(intl.formatMessage(messages.settingsShortcutsRefuseDead));
    if (otherPrimary)
      return refuse(
        intl.formatMessage(messages.settingsShortcutsRefusePrimary),
      );
    // Control alone stays text editing on Apple outside field-local rows.
    if (!binding.mod && !(binding.ctrl && target.local) && !binding.alt)
      return refuse(
        intl.formatMessage(messages.settingsShortcutsRefuseModifier, {
          keys: apple ? (target.local ? "appleLocal" : "apple") : "other",
        }),
      );
    // The search field opens its first nine results with these, by physical digit.
    if (
      target.local &&
      /^Digit[1-9]$/.test(code) &&
      binding.mod &&
      binding.shift &&
      !binding.alt &&
      !binding.ctrl
    )
      return refuse(
        intl.formatMessage(messages.settingsShortcutsRefuseDigits, {
          chord: formatBinding({ key: "1", mod: true, shift: true }, apple)
            .text,
        }),
      );
    // Apple's ⌥⇧⌘V browser paste types a layout-specific key, so match the physical V.
    const applePlainPaste =
      apple &&
      code === "KeyV" &&
      binding.mod &&
      binding.shift &&
      binding.alt &&
      !binding.ctrl;
    if (includes(CLIPBOARD_CHORDS, binding) || applePlainPaste)
      return refuse(
        intl.formatMessage(messages.settingsShortcutsRefuseClipboard, {
          chord,
        }),
      );
    if (
      desktop &&
      includes(apple ? MAC_DESKTOP_CHORDS : DESKTOP_CHORDS, binding)
    )
      return refuse(
        intl.formatMessage(messages.settingsShortcutsRefuseReserved, { chord }),
      );
    const conflict = rows.find(
      (row) =>
        competes(target, row) &&
        row.effective.some((current) => sameBinding(current, binding)),
    );
    if (conflict)
      return refuse(
        intl.formatMessage(messages.settingsShortcutsRefuseConflict, {
          chord,
          title: conflict.title,
          owner: conflict.owner,
        }),
      );
    const isDefault =
      target.defaults.length === 1 &&
      target.defaults.every((current) => sameBinding(current, binding));
    bindings.set(target.key, isDefault ? null : binding);
    setEditing(null);
    // EditableInput handles Enter locally regardless of the held modifiers.
    setNotice(
      !target.local &&
        (binding.key === "Enter" ||
          includes(EDITOR_CHORDS, binding) ||
          includes(EDITOR_FORMAT_CHORDS, binding))
        ? {
            key: target.key,
            tone: "warning",
            message: intl.formatMessage(
              messages.settingsShortcutsSavedEditorWins,
              { chord },
            ),
          }
        : null,
    );
  };

  return (
    <section aria-labelledby="shortcut-settings-title">
      <Header
        id="shortcut-settings-title"
        title={intl.formatMessage(messages.settingsShortcutsTitle)}
      />
      <div className="grid gap-5">
        <MessageKeyPreference
          title={intl.formatMessage(messages.settingsShortcutsSendingTitle)}
          label={intl.formatMessage(messages.settingsShortcutsSendWith, {
            chord: sendChord,
          })}
          description={intl.formatMessage(
            messages.settingsShortcutsSendDescription,
            { chord: sendChord },
          )}
          preference={sendKeyPreference}
        />
        <MessageKeyPreference
          title={intl.formatMessage(messages.settingsShortcutsEditingTitle)}
          label={intl.formatMessage(messages.settingsShortcutsEditLast)}
          description={intl.formatMessage(
            messages.settingsShortcutsEditLastDescription,
          )}
          preference={editKeyPreference}
        />
        {rows.length ? (
          <div className="grid gap-section-gap">
            {shownGroups.map((group) => (
              <section key={group.id}>
                <InlineHeader
                  title={group.label}
                  subtitle={group.description}
                />
                <SettingsGroup>
                  {group.rows.map((row) => (
                    <ShortcutRow
                      key={row.key}
                      row={row}
                      explained={!!group.description}
                      apple={apple}
                      sharedWith={sharedWith(row)}
                      listening={editing === row.key}
                      notice={notice?.key === row.key ? notice : null}
                      onStart={() => start(row.key)}
                      onCancel={() => cancel(row.key)}
                      onCapture={(chord) => capture(row, chord)}
                      onReset={() => {
                        cancel(row.key);
                        setNotice(null);
                        bindings.set(row.key, null);
                      }}
                    />
                  ))}
                </SettingsGroup>
              </section>
            ))}
          </div>
        ) : (
          <p className="m-0 px-control-inset text-body-sm text-subtle">
            {intl.formatMessage(messages.settingsShortcutsNone)}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            disabled={!modified}
            onClick={() => {
              setEditing(null);
              setNotice(null);
              bindings.reset();
            }}
          >
            {intl.formatMessage(messages.settingsShortcutsResetAll)}
          </Button>
        </div>
        {error && (
          <div role="alert" className="grid gap-3 text-body-sm text-standard">
            <p className="m-0">{error}</p>
            <div>
              <Button type="button" onClick={bindings.retry}>
                {intl.formatMessage(messages.settingsShortcutsRetryShortcuts)}
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function MessageKeyPreference({
  title,
  label,
  description,
  preference,
}: {
  title: string;
  label: string;
  description: string;
  preference: typeof sendKeyPreference;
}) {
  const intl = activeIntl();
  const checked = preference.usePreference();
  const [error, setError] = useState<string | null>(null);
  const change = (enabled: boolean) => setError(preference.set(enabled));
  return (
    <section>
      <InlineHeader title={title} />
      <SettingsGroup>
        <SwitchPreferenceRow
          label={label}
          description={description}
          checked={checked}
          onCheckedChange={change}
        />
      </SettingsGroup>
      {error && (
        <div role="alert" className="grid gap-3 text-body-sm text-standard">
          <p className="m-0">{error}</p>
          <div>
            <Button type="button" onClick={() => change(checked)}>
              {intl.formatMessage(messages.settingsShortcutsRetry)}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}

function ShortcutRow({
  row,
  explained,
  apple,
  sharedWith,
  listening,
  notice,
  onStart,
  onCancel,
  onCapture,
  onReset,
}: {
  row: Row;
  /** Its section already says why read-only rows can't change. */
  explained: boolean;
  apple: boolean;
  /** Other listed shortcuts whose effective chord this row also answers to. */
  sharedWith: readonly Row[];
  listening: boolean;
  notice: Notice | null;
  onStart: () => void;
  onCancel: () => void;
  onCapture: (chord: CapturedChord) => void;
  onReset: () => void;
}) {
  const intl = activeIntl();
  const titleId = useId();
  const noticeId = useId();
  const change = useRef<HTMLButtonElement>(null);
  const wasListening = useRef(listening);
  const resetting = useRef(false);
  // Return focus to the row's action when the capture control or the Reset
  // button goes away without the person having moved focus somewhere else.
  useEffect(() => {
    const stopped = wasListening.current && !listening;
    wasListening.current = listening;
    if (
      (stopped || (resetting.current && !row.override)) &&
      document.activeElement === document.body
    )
      change.current?.focus();
    resetting.current = false;
  }, [listening, row.override]);
  return (
    <article aria-labelledby={titleId}>
      <PreferenceRow
        title={
          <h4 id={titleId} className="m-0 text-label-sm">
            {row.title}
          </h4>
        }
        subtitle={
          row.readOnly && explained ? undefined : row.readOnly ||
            row.override ||
            sharedWith.length > 0 ? (
            <>
              {row.readOnly && (
                <span className="block">
                  {intl.formatMessage(messages.settingsShortcutsReservedBy)}
                </span>
              )}
              {row.override && (
                <span className="block">
                  {intl.formatMessage(messages.settingsShortcutsModified)}
                </span>
              )}
              {sharedWith.length > 0 && (
                <span className="block text-subtle">
                  {intl.formatMessage(messages.settingsShortcutsAlsoUsedBy, {
                    others: sharedWith
                      .map((other) => `${other.title} (${other.owner})`)
                      .join(", "),
                  })}
                </span>
              )}
            </>
          ) : undefined
        }
        trailing={
          <>
            {listening ? (
              <KeyCaptureControl
                apple={apple}
                label={intl.formatMessage(messages.settingsShortcutsNewFor, {
                  title: row.title,
                })}
                describedBy={notice ? noticeId : undefined}
                onCapture={onCapture}
                onCancel={onCancel}
              />
            ) : (
              <ShortcutChords chords={row.effective} apple={apple} />
            )}
            {!row.readOnly && (
              <IconButton
                variant="ghost"
                icon={
                  listening ? (
                    <XIcon size={16} aria-hidden="true" />
                  ) : (
                    <PencilSimpleIcon size={16} aria-hidden="true" />
                  )
                }
                title={
                  listening
                    ? intl.formatMessage(messages.settingsShortcutsCancel)
                    : intl.formatMessage(messages.settingsShortcutsChange)
                }
                ref={change}
                type="button"
                size="sm"
                aria-label={
                  listening
                    ? intl.formatMessage(
                        messages.settingsShortcutsCancelChanging,
                        { title: row.title },
                      )
                    : intl.formatMessage(messages.settingsShortcutsChangeFor, {
                        title: row.title,
                      })
                }
                // Keep focus on the listening control so a click here cancels once.
                onMouseDown={(event) => event.preventDefault()}
                onClick={listening ? onCancel : onStart}
              />
            )}
            {row.override && !listening && (
              <Button
                type="button"
                size="sm"
                aria-label={intl.formatMessage(
                  messages.settingsShortcutsResetFor,
                  { title: row.title },
                )}
                onClick={() => {
                  resetting.current = true;
                  onReset();
                }}
              >
                {intl.formatMessage(messages.settingsShortcutsReset)}
              </Button>
            )}
          </>
        }
      />
      {notice && (
        <p
          id={noticeId}
          role="alert"
          className="m-0 text-body-sm text-standard"
        >
          {notice.message}
        </p>
      )}
    </article>
  );
}
