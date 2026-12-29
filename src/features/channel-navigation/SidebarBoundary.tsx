import { m, t } from "./messages";
import { Component, type ComponentProps, type ReactNode } from "react";
import { SidebarFrame } from "./SidebarFrame";
import { SidebarList } from "./SidebarList";
import { Button } from "../../shared/design-system/ui/Button";

export class SidebarBoundary extends Component<
  Pick<ComponentProps<typeof SidebarFrame>, "header" | "panelId"> & {
    children: ReactNode;
  },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="shell-sidebar-default">
        <SidebarFrame
          label={t(m["common.sidebar"])}
          header={this.props.header}
          panelId={this.props.panelId}
        >
          <SidebarList>
            <p role="alert">{t(m["boundary.failed"])}</p>
            <Button onClick={() => this.setState({ failed: false })}>
              {t(m["boundary.retry"])}
            </Button>
          </SidebarList>
        </SidebarFrame>
      </div>
    ) : (
      this.props.children
    );
  }
}
