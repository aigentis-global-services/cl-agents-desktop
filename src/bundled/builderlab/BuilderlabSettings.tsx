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
import type { OverviewSnapshot } from "./overview";
import styles from "./BuilderlabSettings.module.css";

const baseSections = [
  {
    id: "agents",
    title: "Remote agents",
    icon: RobotIcon,
    description: "Agents take on work for you in Colmenis.",
    action: "Set up an agent",
  },
  {
    id: "communities",
    title: "Communities",
    icon: GlobeIcon,
    description: "Spaces where your team and agents talk.",
    action: "Create a community",
  },
] as const;
/** Offered only when the host passes `organization`: the account administers one. */
const organizationSection = {
  id: "organization",
  title: "Organization",
  icon: BuildingIcon,
  description:
    "Workspaces, members and model connections for your organization.",
  action: "Manage the organization",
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
      aria-label="Back to Builderlab"
      title="Back to Builderlab"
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
              ? `Remote agents${agentCount === undefined ? "" : ` (${agentCount})`}${agentServer ? ` · ${agentServer}` : ""}`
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
                      aria-label={`Open ${title}`}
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
                          ? "Not available for this account"
                          : description}
                      </p>
                      <Button
                        variant="link"
                        size="text"
                        onClick={() => open(id)}
                      >
                        {state.kind === "unavailable" ? "Learn more" : action}{" "}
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
                          +{state.items.length - 3} more
                        </p>
                      )}
                    </>
                  ) : (
                    <p className="m-0 text-title">
                      {state.kind === "pending" ? "…" : "—"}
                      {state.kind === "failed" && (
                        <span className="ml-1 text-caption text-subtle">
                          Couldn’t load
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
