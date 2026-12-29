import { Component, type ReactNode } from "react";
import type { PanelProps, RegisteredPanel } from "./service";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const copy = plain(
  defineMessages({
    title: {
      id: "navigation.panel.failed",
      defaultMessage: "This panel couldn’t open",
    },
  }),
);

// Pages own placement and closing; this boundary contains a plugin's render errors.
export function PanelView({
  panel,
  contentKey,
  ...props
}: PanelProps & {
  panel: RegisteredPanel;
  /** Host-owned identity when several addresses inspect the same content. */
  contentKey?: string | undefined;
}) {
  const Content = panel.component;
  return (
    <PanelBoundary
      key={`${panel.key}:${panel.revision}:${contentKey ?? props.target}`}
    >
      <Content {...props} />
    </PanelBoundary>
  );
}

class PanelBoundary extends Component<
  { children: ReactNode },
  { error: string | null }
> {
  state: { error: string | null } = { error: null };
  static getDerivedStateFromError(error: unknown) {
    return { error: String(error) };
  }
  render() {
    return this.state.error ? (
      <div role="alert" className="notice">
        <h3>{activeIntl().formatMessage(copy.title)}</h3>
        <p>{this.state.error}</p>
      </div>
    ) : (
      this.props.children
    );
  }
}
