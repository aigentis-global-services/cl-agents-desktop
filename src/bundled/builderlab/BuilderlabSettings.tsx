import {
  useLayoutEffect,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import {
  CaretLeftIcon,
  ArrowRightIcon,
  ArrowUpRightIcon,
  BuildingIcon,
  GlobeIcon,
  RobotIcon,
} from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { Header } from "../../shared/design-system/ui/Header";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import { useActiveLocale } from "../../i18n/locale";
import type { OverviewSnapshot } from "./overview";
import styles from "./BuilderlabSettings.module.css";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    settingsBuilderlabAgentsTitle: {
      id: "settings.builderlab.agentsTitle",
      defaultMessage: "Remote agents",
    },
    settingsBuilderlabAgentsDescription: {
      id: "settings.builderlab.agentsDescription",
      defaultMessage: "Agents take on work for you in Colmenis.",
    },
    settingsBuilderlabAgentsAction: {
      id: "settings.builderlab.agentsAction",
      defaultMessage: "Set up an agent",
    },
    settingsBuilderlabCommunitiesTitle: {
      id: "settings.builderlab.communitiesTitle",
      defaultMessage: "Communities",
    },
    settingsBuilderlabCommunitiesDescription: {
      id: "settings.builderlab.communitiesDescription",
      defaultMessage: "Spaces where your team and agents talk.",
    },
    settingsBuilderlabCommunitiesAction: {
      id: "settings.builderlab.communitiesAction",
      defaultMessage: "Create a community",
    },
    settingsBuilderlabOrganizationTitle: {
      id: "settings.builderlab.organizationTitle",
      defaultMessage: "Organization",
    },
    settingsBuilderlabOrganizationDescription: {
      id: "settings.builderlab.organizationDescription",
      defaultMessage:
        "Workspaces, members and model connections for your organization.",
    },
    settingsBuilderlabOrganizationAction: {
      id: "settings.builderlab.organizationAction",
      defaultMessage: "Manage the organization",
    },
    settingsBuilderlabBack: {
      id: "settings.builderlab.back",
      defaultMessage: "Back to Builderlab",
    },
    settingsBuilderlabRemoteAgents: {
      id: "settings.builderlab.remoteAgents",
      defaultMessage:
        "Remote agents{count, select, none {} other { ({count})}}{server, select, none {} other { · {server}}}",
    },
    settingsBuilderlabOpen: {
      id: "settings.builderlab.open",
      defaultMessage: "Open {title}",
    },
    settingsBuilderlabUnavailable: {
      id: "settings.builderlab.unavailable",
      defaultMessage: "Not available for this account",
    },
    settingsBuilderlabLearnMore: {
      id: "settings.builderlab.learnMore",
      defaultMessage: "Learn more",
    },
    settingsBuilderlabMore: {
      id: "settings.builderlab.more",
      defaultMessage: "+{count} more",
    },
    settingsBuilderlabCouldntLoad: {
      id: "settings.builderlab.couldntLoad",
      defaultMessage: "Couldn’t load",
    },
  }),
);

const baseSections = [
  {
    id: "agents",
    get title() {
      return activeIntl().formatMessage(messages.settingsBuilderlabAgentsTitle);
    },
    icon: RobotIcon,
    get description() {
      return activeIntl().formatMessage(
        messages.settingsBuilderlabAgentsDescription,
      );
    },
    get action() {
      return activeIntl().formatMessage(
        messages.settingsBuilderlabAgentsAction,
      );
    },
  },
  {
    id: "communities",
    get title() {
      return activeIntl().formatMessage(
        messages.settingsBuilderlabCommunitiesTitle,
      );
    },
    icon: GlobeIcon,
    get description() {
      return activeIntl().formatMessage(
        messages.settingsBuilderlabCommunitiesDescription,
      );
    },
    get action() {
      return activeIntl().formatMessage(
        messages.settingsBuilderlabCommunitiesAction,
      );
    },
  },
] as const;
/** Offered only when the host passes `organization`: the account administers one. */
const organizationSection = {
  id: "organization",
  get title() {
    return activeIntl().formatMessage(
      messages.settingsBuilderlabOrganizationTitle,
    );
  },
  icon: BuildingIcon,
  get description() {
    return activeIntl().formatMessage(
      messages.settingsBuilderlabOrganizationDescription,
    );
  },
  get action() {
    return activeIntl().formatMessage(
      messages.settingsBuilderlabOrganizationAction,
    );
  },
} as const;
type Section = "agents" | "communities" | "organization";

/** A section keeps navigation beside its heading and outside the heading name. */
export function ManagementHeader({
  navigation,
  title,
  ...props
}: ComponentProps<typeof Header> & { navigation?: ReactNode }) {
  return (
    <div className={styles.managementHeader}>
      {navigation && <div className={styles.navigation}>{navigation}</div>}
      <div className={styles.heading}>
        <Header
          {...props}
          title={<span className={styles.managementTitle}>{title}</span>}
        />
      </div>
    </div>
  );
}

/** Local management views share the Settings contribution's account and lifetime. */
export function BuilderlabSettings({
  active,
  account,
  keepAccountVisible = false,
  initialSection,
  communities,
  agents,
  organization,
  onboarding,
  summaries,
  agentServer,
}: {
  active(): boolean;
  account: ReactNode;
  /** Keep sign-in, cancellation and recovery reachable inside either section. */
  keepAccountVisible?: boolean;
  initialSection?: Section | undefined;
  communities(navigation: ReactNode): ReactNode;
  agents: ReactNode;
  /** The organization admin section, for an account that administers one.
   * Built only once it has been opened, so nothing is read before then. */
  organization?: ((navigation: ReactNode) => ReactNode) | undefined;
  /** The create-your-organization screen, for an account in none; shown
   * above everything else. */
  onboarding?: ReactNode;
  summaries?: Partial<Record<Section, OverviewSnapshot>>;
  /** The sign-in server remote agents use, when it is not this account's. */
  agentServer?: string | undefined;
}) {
  useActiveLocale();
  const intl = activeIntl();
  const sections = organization
    ? [...baseSections, organizationSection]
    : baseSections;
  const [chosen, setSelected] = useState(initialSection);
  // A section the account no longer has, such as after a permissions
  // re-read, is not shown.
  const selected = sections.some(({ id }) => id === chosen)
    ? chosen
    : undefined;
  const [organizationOpened, setOrganizationOpened] = useState(false);
  if (selected === "organization" && !organizationOpened)
    setOrganizationOpened(true);
  const triggers = useRef<Partial<Record<Section, HTMLElement | null>>>({});
  const back = useRef<HTMLButtonElement | null>(null);
  const previous = useRef(selected);
  useLayoutEffect(() => {
    const origin = previous.current;
    if (selected === origin) return;
    previous.current = selected;
    if (selected) back.current?.focus();
    else if (origin) triggers.current[origin]?.focus({ preventScroll: true });
  }, [selected]);
  const section = sections.find(({ id }) => id === selected);
  const hideAccount = !!selected && !keepAccountVisible;
  const agentCount =
    summaries?.agents?.kind === "filled"
      ? summaries.agents.items.length
      : undefined;
  const open = (id: Section) => {
    if (active()) setSelected(id);
  };
  const navigation = (
    <IconButton
      ref={back}
      aria-label={intl.formatMessage(messages.settingsBuilderlabBack)}
      title={intl.formatMessage(messages.settingsBuilderlabBack)}
      hint="familiar"
      icon={<CaretLeftIcon />}
      onClick={() => {
        if (active()) setSelected(undefined);
      }}
    />
  );
  const ordered = [...sections].sort((a, b) => {
    const aEmpty = ["empty", "unavailable"].includes(
      summaries?.[a.id]?.kind ?? "empty",
    );
    const bEmpty = ["empty", "unavailable"].includes(
      summaries?.[b.id]?.kind ?? "empty",
    );
    return (
      Number(aEmpty) - Number(bEmpty) ||
      (aEmpty && bEmpty
        ? Number(a.id === "agents") - Number(b.id === "agents")
        : 0)
    );
  });
  return (
    <section aria-label="Builderlab">
      {selected !== "communities" && selected !== "organization" && (
        <ManagementHeader
          navigation={section && navigation}
          id="builderlab-title"
          title={
            selected === "agents"
              ? intl.formatMessage(messages.settingsBuilderlabRemoteAgents, {
                  count: agentCount === undefined ? "none" : String(agentCount),
                  server: agentServer ? agentServer : "none",
                })
              : "Builderlab"
          }
        />
      )}
      {onboarding && (
        <div hidden={!!selected} inert={!!selected} className="mb-4">
          {onboarding}
        </div>
      )}
      <div className={styles.account} hidden={hideAccount} inert={hideAccount}>
        <SettingsGroup layout="form">{account}</SettingsGroup>
      </div>
      <div hidden={!!selected} inert={!!selected}>
        <div className={styles.grid}>
          {ordered.map(({ id, title, icon: Icon, description, action }) => {
            const state = summaries?.[id] ?? { kind: "empty" };
            return (
              <section
                key={id}
                className={styles.card}
                aria-label={title}
                data-state={state.kind}
              >
                <div className={styles.top}>
                  <h3 className={`${styles.title} text-label-sm`}>
                    <Icon size={24} aria-hidden="true" />
                    {title}
                  </h3>
                  <span className={styles.action}>
                    <IconButton
                      ref={(node) => {
                        triggers.current[id] = node;
                      }}
                      variant="prominent"
                      shape="round"
                      aria-label={intl.formatMessage(
                        messages.settingsBuilderlabOpen,
                        { title },
                      )}
                      icon={<ArrowUpRightIcon size={16} aria-hidden="true" />}
                      onClick={() => open(id)}
                    />
                  </span>
                </div>
                <div className={styles.body}>
                  {state.kind === "empty" || state.kind === "unavailable" ? (
                    <div className={styles.prompt}>
                      <p className="m-0 text-body-sm text-subtle">
                        {state.kind === "unavailable"
                          ? intl.formatMessage(
                              messages.settingsBuilderlabUnavailable,
                            )
                          : description}
                      </p>
                      <Button
                        variant="link"
                        size="text"
                        onClick={() => open(id)}
                      >
                        {state.kind === "unavailable"
                          ? intl.formatMessage(
                              messages.settingsBuilderlabLearnMore,
                            )
                          : action}{" "}
                        <ArrowRightIcon aria-hidden="true" />
                      </Button>
                    </div>
                  ) : state.kind === "filled" ? (
                    <>
                      <ul className={styles.list}>
                        {state.items.slice(0, 3).map((item) => (
                          <li
                            key={item.key}
                            className={`${styles.line} text-body-sm text-subtle`}
                          >
                            {item.label}
                            {item.note ? ` · ${item.note}` : ""}
                          </li>
                        ))}
                      </ul>
                      {state.items.length > 3 && (
                        <p className="m-0 text-caption text-subtle">
                          {intl.formatMessage(messages.settingsBuilderlabMore, {
                            count: state.items.length - 3,
                          })}
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="m-0 text-title">
                      {state.kind === "pending" ? "…" : "—"}
                      {state.kind === "failed" && (
                        <span className="ml-1 text-caption text-subtle">
                          {intl.formatMessage(
                            messages.settingsBuilderlabCouldntLoad,
                          )}
                        </span>
                      )}
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </div>
      {sections.map(({ id }) => (
        // Mount once on entry: the overview and section share the same reads.
        <div key={id} hidden={selected !== id} inert={selected !== id}>
          {id === "communities"
            ? communities(selected === id ? navigation : undefined)
            : id === "organization"
              ? organizationOpened &&
                organization?.(selected === id ? navigation : undefined)
              : agents}
        </div>
      ))}
    </section>
  );
}
