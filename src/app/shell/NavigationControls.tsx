import { IconButton } from "../../shared/design-system/ui/IconButton";
import { activeIntl } from "../../i18n/intl";
import { useSyncExternalStore } from "react";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
} from "../../shared/design-system/icons/index";
import type { Navigation } from "../../features/navigation/controller";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";

const copy = plain(
  defineMessages({
    history: {
      id: "shell.navigation.history",
      defaultMessage: "Navigation history",
    },
    back: { id: "shell.navigation.back", defaultMessage: "Go back" },
    forward: { id: "shell.navigation.forward", defaultMessage: "Go forward" },
  }),
);

export function NavigationControls({ navigation }: { navigation: Navigation }) {
  const state = useSyncExternalStore(navigation.subscribe, navigation.snapshot);
  return (
    <nav
      className="flex shrink-0 items-center gap-0"
      aria-label={activeIntl().formatMessage(copy.history)}
    >
      <IconButton
        hint="familiar"
        type="button"
        variant="ghost"
        aria-label={activeIntl().formatMessage(copy.back)}
        title={activeIntl().formatMessage(copy.back)}
        disabled={!state.canGoBack}
        onClick={navigation.back}
        icon={<ArrowLeftIcon size={16} aria-hidden="true" />}
      />
      <IconButton
        hint="familiar"
        type="button"
        variant="ghost"
        aria-label={activeIntl().formatMessage(copy.forward)}
        title={activeIntl().formatMessage(copy.forward)}
        disabled={!state.canGoForward}
        onClick={navigation.forward}
        icon={<ArrowRightIcon size={16} aria-hidden="true" />}
      />
    </nav>
  );
}
