import { bindingKey } from "../../shared/keyboard-key";
import { defineMessages, type MessageDescriptor } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";
import type { KeyBinding } from "./bindings";

/** The dispatcher's platform test: `mod` is Command here and Control elsewhere. */
export const isApplePlatform = (platform: string) =>
  /Mac|iPhone|iPad/.test(platform);

export type FormattedBinding = Readonly<{
  /** One entry per key chip, e.g. ["⇧", "⌘", "K"] or ["Ctrl", "Shift", "K"]. */
  parts: readonly string[];
  /** Compact display text, e.g. "⇧⌘K" or "Ctrl+Shift+K". */
  text: string;
  /** Plain words for assistive technology, e.g. "Shift Command K". */
  label: string;
}>;

type Words = readonly [display: string, spoken: string];
const keyText = plain(
  defineMessages({
    space: { id: "shortcuts.key.space", defaultMessage: "Space" },
    enter: { id: "shortcuts.key.enter", defaultMessage: "Enter" },
    escape: { id: "shortcuts.key.escape", defaultMessage: "Escape" },
    tab: { id: "shortcuts.key.tab", defaultMessage: "Tab" },
    backspace: { id: "shortcuts.key.backspace", defaultMessage: "Backspace" },
    delete: { id: "shortcuts.key.delete", defaultMessage: "Delete" },
    home: { id: "shortcuts.key.home", defaultMessage: "Home" },
    end: { id: "shortcuts.key.end", defaultMessage: "End" },
    pageUp: { id: "shortcuts.key.pageUp.display", defaultMessage: "PageUp" },
    pageUpSpoken: {
      id: "shortcuts.key.pageUp.spoken",
      defaultMessage: "Page Up",
    },
    pageDown: {
      id: "shortcuts.key.pageDown.display",
      defaultMessage: "PageDown",
    },
    pageDownSpoken: {
      id: "shortcuts.key.pageDown.spoken",
      defaultMessage: "Page Down",
    },
    up: { id: "shortcuts.key.arrowUp.spoken", defaultMessage: "Up Arrow" },
    down: {
      id: "shortcuts.key.arrowDown.spoken",
      defaultMessage: "Down Arrow",
    },
    left: {
      id: "shortcuts.key.arrowLeft.spoken",
      defaultMessage: "Left Arrow",
    },
    right: {
      id: "shortcuts.key.arrowRight.spoken",
      defaultMessage: "Right Arrow",
    },
    control: { id: "shortcuts.key.control", defaultMessage: "Control" },
    option: { id: "shortcuts.key.option", defaultMessage: "Option" },
    shiftWord: { id: "shortcuts.key.shift", defaultMessage: "Shift" },
    command: { id: "shortcuts.key.command", defaultMessage: "Command" },
    ctrl: { id: "shortcuts.key.ctrl", defaultMessage: "Ctrl" },
    alt: { id: "shortcuts.key.alt", defaultMessage: "Alt" },
  }),
);
const word = (message: MessageDescriptor) =>
  activeIntl().formatMessage(message);
const NAMED_KEYS: Readonly<
  Record<string, readonly [MessageDescriptor, MessageDescriptor]>
> = {
  " ": [keyText.space, keyText.space],
  enter: [keyText.enter, keyText.enter],
  escape: [keyText.escape, keyText.escape],
  tab: [keyText.tab, keyText.tab],
  backspace: [keyText.backspace, keyText.backspace],
  delete: [keyText.delete, keyText.delete],
  home: [keyText.home, keyText.home],
  end: [keyText.end, keyText.end],
  pageup: [keyText.pageUp, keyText.pageUpSpoken],
  pagedown: [keyText.pageDown, keyText.pageDownSpoken],
};
const ARROWS: Readonly<Record<string, readonly [string, MessageDescriptor]>> = {
  arrowup: ["↑", keyText.up],
  arrowdown: ["↓", keyText.down],
  arrowleft: ["←", keyText.left],
  arrowright: ["→", keyText.right],
};
const specialKey = (normalized: string): Words | undefined => {
  if (Object.hasOwn(NAMED_KEYS, normalized)) {
    const [display, spoken] = NAMED_KEYS[normalized] as readonly [
      MessageDescriptor,
      MessageDescriptor,
    ];
    return [word(display), word(spoken)];
  }
  if (Object.hasOwn(ARROWS, normalized)) {
    const [glyph, spoken] = ARROWS[normalized] as readonly [
      string,
      MessageDescriptor,
    ];
    return [glyph, word(spoken)];
  }
  return undefined;
};
type Modifiers = readonly (readonly [
  "ctrl" | "alt" | "shift" | "mod",
  Words,
])[];
// Apple follows the platform convention Control, Option, Shift, Command.
const appleModifiers = (): Modifiers => [
  ["ctrl", ["⌃", word(keyText.control)]],
  ["alt", ["⌥", word(keyText.option)]],
  ["shift", ["⇧", word(keyText.shiftWord)]],
  ["mod", ["⌘", word(keyText.command)]],
];
const otherModifiers = (): Modifiers => [
  ["mod", [word(keyText.ctrl), word(keyText.control)]],
  ["alt", [word(keyText.alt), word(keyText.alt)]],
  ["shift", [word(keyText.shiftWord), word(keyText.shiftWord)]],
];

/** One formatter for every chord in the UI, so hints cannot drift from the dispatcher. */
export function formatBinding(
  binding: KeyBinding,
  apple: boolean,
): FormattedBinding {
  const name = bindingKey(binding.key);
  const normalized = name.toLowerCase();
  const special = specialKey(normalized);
  const key: Words = special ?? [
    name.length === 1 ? name.toUpperCase() : name,
    name.length === 1 ? name.toUpperCase() : name,
  ];
  const modifiers = (apple ? appleModifiers() : otherModifiers())
    .filter(([flag]) => binding[flag])
    .map(([, words]) => words);
  const parts = [...modifiers, key];
  return Object.freeze({
    parts: Object.freeze(parts.map(([display]) => display)),
    text: parts.map(([display]) => display).join(apple ? "" : "+"),
    label: parts.map(([, spoken]) => spoken).join(" "),
  });
}
