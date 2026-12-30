import { IconButton } from "../../shared/design-system/ui/IconButton";
import { activeIntl } from "../../i18n/intl";
import { Component, useState, type ReactNode } from "react";
import { SidebarIcon } from "../../shared/design-system/icons/index";
import type { RegisteredPanel } from "../../features/panels/service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";

const copy = plain(
  defineMessages({
    unavailable: {
      id: "shell.panel.unavailable",
      defaultMessage: "{title} controls unavailable",
    },
  }),
);

export function PanelLaunchers({
  panels,
  selected,
  launch,
}: {
  panels: readonly RegisteredPanel[];
  selected: RegisteredPanel | undefined;
  launch(panel: RegisteredPanel, trigger: HTMLButtonElement): void;
}) {
  return panels
    .filter((panel) => panel.launcher || panel.toolbar)
    .map((panel) =>
      panel.toolbar ? (
        <ToolbarBoundary
          key={`${panel.key}:${panel.revision}`}
          title={panel.title}
        >
          <panel.toolbar />
        </ToolbarBoundary>
      ) : (
        <IconButton
          type="button"
          key={`${panel.key}:${panel.revision}`}
          variant="chrome"
          aria-label={panel.title}
          title={panel.title}
          aria-expanded={panel === selected}
          onClick={(event) => launch(panel, event.currentTarget)}
          icon={
            <LauncherIcon
              key={panel.launcher?.icon}
              src={panel.launcher?.icon ?? ""}
            />
          }
        />
      ),
    );
}
function LauncherIcon({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <SidebarIcon size={16} aria-hidden="true" />
  ) : (
    <img
      src={src}
      alt=""
      className="object-contain"
      onError={() => setFailed(true)}
    />
  );
}

class ToolbarBoundary extends Component<
  { title: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <span role="status" className="text-caption text-secondary">
        {activeIntl().formatMessage(copy.unavailable, {
          title: this.props.title,
        })}
      </span>
    ) : (
      this.props.children
    );
  }
}
