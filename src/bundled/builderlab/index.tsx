import { BuilderlabIdentityRow } from "./login/IdentityRow";
import {
  useLayoutEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { OverviewObserver, OverviewSnapshot } from "./overview";
import type { PluginModule } from "../../plugins/api";
import type { PageNavigation } from "../../features/navigation/service";
import { handoffFederatedBackupSession } from "../../features/identity/backup";
import { nativeIdentityEnabled } from "../../features/identity/service";
import { Login } from "./login/Login";
import { browserLoginAvailable, oauthTarget } from "./oauth/browser";
import { brokerBuilderlab, createDevSession } from "./dev-session";
import {
  createNativeSession,
  followCommunity,
  nativeBuilderlab,
} from "./session";
import { createAgentClient } from "./agents/client";
import { createAdminClient } from "./admin/client";
import { communitiesSource } from "./admin/communities";
import { AdminPanel } from "./admin/AdminPanel";
import { hostUploader } from "./admin/upload";
import { useAdministersCommunity } from "./admin/use-administers";
import { startTurnStatusRecovery } from "./agents/turn-status";
import { RemoteAgents } from "./agents/RemoteAgents";
import { builderlabType } from "./adapter-type";
import { createKnownCommunitiesClient } from "./known-communities/client";
import { startKnownCommunitiesSync } from "./known-communities/sync";
import { offerBuilderlabDecisions } from "./decisions";
import { offerBuilderlabSpeech } from "./speech";
import type { AgentProviderSnapshot } from "../../features/agents/service";
import { InlineHeader } from "../../shared/design-system/ui/Header";
import { useAgentsSnapshot } from "../../features/agents/react";
import { agentTarget } from "../agents/routes";
import { BuilderlabSettings, ManagementHeader } from "./BuilderlabSettings";
import { BuilderlabLogoIcon } from "../../shared/design-system/icons";
import { HostedCommunities } from "./communities/HostedCommunities";
import { brokerApi, createApi } from "./communities/api";
import { createNativeBackend } from "./communities/native";
import { hostedAgentSettings } from "./service";
import { applyApps } from "./apps";
import { createOrganizationsClient } from "./organizations/client";
import { createOrganizationContext } from "./organizations/context";
import { createOnboardingClient } from "./onboarding/client";
import { createChannelLinksClient } from "./channel-links/client";
import { createChannelLinksStore } from "./channel-links/store";
import { channelLinkSource } from "./channel-links/source";
import { communityHost } from "../../features/messages/community-host";
import { communityHostSuffix } from "./onboarding/model";
import { OrganizationOnboarding } from "./onboarding/OrganizationOnboarding";
import { useAccountStatus } from "./onboarding/use-account-status";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    setUpTitle: {
      id: "auth.builderlab.setUpTitle",
      defaultMessage: "Set up your organization",
    },
    setUpHint: {
      id: "auth.builderlab.setUpHint",
      defaultMessage:
        "Your account isn’t part of an organization yet. Create one to start a community for your team and agents.",
    },
    setUp: { id: "auth.builderlab.setUp", defaultMessage: "Set up" },
    later: { id: "auth.builderlab.later", defaultMessage: "Later" },
    logIn: {
      id: "auth.builderlab.logIn",
      defaultMessage: "Log in to Builderlab",
    },
    unavailableAccount: {
      id: "auth.builderlab.unavailableAccount",
      defaultMessage: "Unavailable for this account",
    },
    connection: {
      id: "auth.builderlab.connection",
      defaultMessage: "Connection",
    },
    remoteUnavailable: {
      id: "auth.builderlab.remoteUnavailable",
      defaultMessage:
        "Builderlab remote agents are unavailable for this account.",
    },
    communities: {
      id: "auth.builderlab.communities",
      defaultMessage: "Communities",
    },
  }),
);

const CREATE_DISMISSED = "builderlab:create-dismissed";
const noSubscription = () => () => {};

export const inject = [
  "host",
  "settingsCards",
  "agents",
  "relay",
  "panels",
  "browser",
  "knownCommunities",
  "communityJoin",
  "decisions",
  "speech",
  "navigation",
  ...(nativeBuilderlab() ? ["federatedIdentity"] : []),
];
export const apply: PluginModule["apply"] = (ctx) => {
  // Settings can render again after this context is gone, when a late reply
  // arrives; the service is read once, here.
  const agentService = ctx.agents;
  // Builderlab signs in with the native NIP-FI session, or in live
  // development with the broker's. A build with neither has no Builderlab.
  const dev = brokerBuilderlab() ? createDevSession() : undefined;
  if (!dev && !nativeBuilderlab()) return;
  let unavailable = "";
  try {
    oauthTarget();
  } catch (error) {
    unavailable =
      error instanceof Error
        ? error.message
        : "Builderlab sign-in is unavailable.";
  }
  const session = dev?.session ?? createNativeSession(ctx.federatedIdentity);
  ctx.effect(() => () => session.dispose());
  // Remote agents and speech use the sign-in server of the community in view;
  // the rest of Builderlab stays with the build's.
  const agentSession = dev
    ? session
    : followCommunity(session, ctx.federatedIdentity, ctx.relay);
  if (agentSession !== session) ctx.effect(() => () => agentSession.dispose());
  const loginAvailable = (!!dev || browserLoginAvailable()) && !unavailable;
  const openSettings = (section: string) =>
    void ctx.navigation.open({ version: 1, kind: "settings", section });
  // An FI build signs out where its shared organization sign-in is managed.
  const openIdentity = !nativeBuilderlab()
    ? undefined
    : () =>
        void ctx.navigation.open({
          version: 1,
          kind: "settings",
          section: "identity",
          part: "organization-sign-in",
        });
  // An app that refuses the sign-in sends you where it is renewed: Identity in
  // an FI build, this card in live development.
  applyApps(
    ctx,
    session,
    loginAvailable,
    dev?.apps,
    openIdentity ?? (() => openSettings("block.builderlab/login")),
  );
  const handoff = (signedIn: boolean) =>
    handoffFederatedBackupSession(
      signedIn ? ctx.federatedIdentity.snapshot().revision : null,
    );
  const backupSession = () => {
    if (!nativeIdentityEnabled()) return;
    handoff(session.snapshot().status === "signed-in");
  };
  ctx.effect(() => {
    const stop = session.subscribe(backupSession);
    return () => {
      stop();
      if (nativeIdentityEnabled()) handoff(false);
    };
  });
  // The account's community list follows this sign-in.
  // Where no sign-in is possible, no owner runs, so the rail has no sync to
  // report on.
  if (loginAvailable)
    ctx.effect(() =>
      startKnownCommunitiesSync({
        client: createKnownCommunitiesClient(session),
        session,
        knownCommunities: ctx.knownCommunities,
      }),
    );
  // The organization the person works in. The switcher lists that
  // organization's communities; choosing another needs no new sign-in.
  const scopes = loginAvailable
    ? ctx.reflect.get("communityScopes")
    : undefined;
  const organizations = scopes
    ? createOrganizationContext({
        client: createOrganizationsClient(session),
        session,
      })
    : undefined;
  if (scopes && organizations) {
    ctx.effect(() => () => organizations.dispose());
    scopes.register(organizations.scope);
  }
  // Shared channels, where Builderlab serves them.
  const channelLinks = loginAvailable
    ? ctx.reflect.get("channelLinks")
    : undefined;
  const linksClient = createChannelLinksClient(session);
  const linksOrganizations = createOrganizationsClient(session);
  const linksStore = channelLinks
    ? createChannelLinksStore({
        client: linksClient,
        session,
        organizations: linksOrganizations,
      })
    : undefined;
  if (channelLinks && linksStore) {
    ctx.effect(() => () => linksStore.dispose());
    channelLinks.register(
      channelLinkSource({
        client: linksClient,
        store: linksStore,
        organizations: linksOrganizations,
        join: (relayUrl) => void ctx.communityJoin?.open(relayUrl),
      }),
    );
  }
  /** The channels of a community the app is connected to, to share one. */
  const channelsOf = (host: string) => {
    const { session: relay, origin } = ctx.relay.snapshot();
    if (!origin || communityHost(origin) !== host) return undefined;
    return relay.channels
      .list()
      .channels.filter(
        (channel) =>
          (channel.channelType === "stream" ||
            channel.channelType === "forum") &&
          !channel.archived,
      )
      .map((channel) => ({ id: channel.id, name: channel.name }));
  };
  const onboardingClient = createOnboardingClient(session);
  // An account in no organization is told once per sign-in where to create one.
  const notices = loginAvailable ? ctx.reflect.get("notices") : undefined;
  if (notices) {
    let prompted: unknown;
    ctx.effect(() => {
      const controller = new AbortController();
      const prompt = () => {
        if (session.snapshot().status !== "signed-in") return;
        const credential = session.credential();
        if (prompted === credential) return;
        prompted = credential;
        void onboardingClient
          .status(controller.signal)
          .then(async (status) => {
            if (!status.needsOrganization) return;
            const picked = await notices.show(
              {
                title: activeIntl().formatMessage(messages.setUpTitle),
                description: activeIntl().formatMessage(messages.setUpHint),
                actions: [
                  {
                    id: "set-up",
                    label: activeIntl().formatMessage(messages.setUp),
                    prominent: true,
                  },
                  {
                    id: "later",
                    label: activeIntl().formatMessage(messages.later),
                  },
                ],
              },
              { signal: controller.signal },
            );
            if (picked === "set-up") openSettings("block.builderlab/login");
          })
          .catch(() => {});
      };
      prompt();
      const stop = session.subscribe(prompt);
      return () => {
        stop();
        controller.abort();
      };
    });
  }
  const agents = createAgentClient(agentSession);
  const admin = createAdminClient(session);
  const organizationsClient = createOrganizationsClient(session);
  const adminCommunities = communitiesSource(
    organizationsClient,
    organizationsClient,
  );
  if (loginAvailable)
    ctx.effect(() =>
      startTurnStatusRecovery({
        relay: ctx.relay,
        session: agentSession,
        client: agents,
      }),
    );
  if (!unavailable) {
    let providerState: AgentProviderSnapshot = {
      readiness: "attention",
      attentionLabel: activeIntl().formatMessage(messages.logIn),
    };
    const providerListeners = new Set<() => void>();
    const updateProvider = () => {
      const state = agentSession.snapshot();
      providerState = Object.freeze(
        state.status === "signed-in"
          ? state.account?.canUseRemoteAgents
            ? { readiness: "ready" }
            : {
                readiness: "attention",
                attentionLabel: null,
                attentionDescription: activeIntl().formatMessage(
                  messages.unavailableAccount,
                ),
              }
          : state.status === "pending"
            ? { readiness: "checking", blocking: true }
            : {
                readiness: "attention",
                attentionLabel: activeIntl().formatMessage(messages.logIn),
              },
      );
      for (const listener of providerListeners) listener();
    };
    const stopProvider = agentSession.subscribe(updateProvider);
    const ProviderDialogBody = () => {
      const state = useSyncExternalStore(
        agentSession.subscribe,
        agentSession.snapshot,
      );
      return (
        <div className="grid gap-3">
          <InlineHeader
            level={3}
            title={activeIntl().formatMessage(messages.connection)}
          />
          <Login
            session={agentSession}
            available={loginAvailable}
            active={() => true}
            showHeading={false}
            openIdentity={openIdentity}
          />
          {state.status === "signed-in" &&
            !state.account?.canUseRemoteAgents && (
              <p role="status" className="text-body-sm text-secondary">
                {activeIntl().formatMessage(messages.remoteUnavailable)}
              </p>
            )}
        </div>
      );
    };
    ctx.agents.register({
      ...builderlabType(
        agents,
        agentSession,
        ctx.relay,
        openIdentity,
        openSettings,
      ),
      provider: {
        snapshot: () => providerState,
        subscribe: (listener) => {
          providerListeners.add(listener);
          return () => providerListeners.delete(listener);
        },
        check: updateProvider,
        DialogBody: ProviderDialogBody,
      },
    });
    ctx.effect(() => () => stopProvider());
    // Native validation stays in place; the dev transport uses a public revision.
    offerBuilderlabDecisions(
      ctx,
      session,
      loginAvailable,
      dev?.decide,
      openIdentity,
    );
    // Speech bills the community in view, so like remote agents it signs in
    // at that community's server: a Builderlab customer's has its own.
    offerBuilderlabSpeech(
      ctx,
      agentSession,
      loginAvailable,
      dev?.connectSpeech,
      openIdentity,
    );
    ctx.provide("builderlab", hostedAgentSettings(agentSession, agents));
  }
  // Link the Colmenis key at sign-in. Best effort: activation links again and
  // reports why when it cannot.
  let linked: unknown;
  let linking = Promise.resolve();
  const accountAgents =
    agentSession === session ? agents : createAgentClient(session);
  ctx.effect(() =>
    session.subscribe(() => {
      if (session.snapshot().status !== "signed-in") return;
      const credential = session.credential();
      if (linked === credential) return;
      linked = credential;
      linking = accountAgents
        .link(new AbortController().signal)
        .catch(() => {});
    }),
  );
  // Desktop communities use this sign-in. Live development with a pinned
  // viewer keeps the broker, which signs in and signs bindings on its own.
  const communities =
    dev?.communities ??
    (!nativeIdentityEnabled()
      ? brokerApi
      : loginAvailable
        ? createApi(createNativeBackend(session, () => linking))
        : null);
  const Communities = ({
    active,
    onOverview,
    navigation,
    initialCreate,
    onCreateClose,
  }: {
    active(): boolean;
    onOverview: OverviewObserver;
    navigation: ReactNode;
    initialCreate: boolean;
    onCreateClose(): void;
  }) => {
    const state = useSyncExternalStore(session.subscribe, session.snapshot);
    useLayoutEffect(() => {
      if (
        active() &&
        (!communities ||
          (communities !== brokerApi && state.status !== "signed-in"))
      )
        onOverview({ kind: "empty" });
    }, [active, onOverview, state.status]);
    const heading = (
      <ManagementHeader
        navigation={navigation}
        title={activeIntl().formatMessage(messages.communities)}
      />
    );
    if (!communities) return heading;
    if (communities === brokerApi)
      return (
        <HostedCommunities
          initialCreate={initialCreate}
          onCreateClose={onCreateClose}
          navigation={navigation}
          api={communities}
          active={active}
          onOverview={onOverview}
          join={ctx.communityJoin?.open}
        />
      );
    const viewer =
      state.status === "signed-in" && dev ? session.viewerSession() : undefined;
    return state.status === "signed-in" ? (
      <HostedCommunities
        initialCreate={initialCreate}
        onCreateClose={onCreateClose}
        navigation={navigation}
        key={
          viewer && "broker" in viewer
            ? viewer.broker.revision
            : state.account?.subject
        }
        api={communities}
        active={active}
        onOverview={onOverview}
        join={ctx.communityJoin?.open}
        sharedSignIn
      />
    ) : (
      heading
    );
  };
  const Settings = ({
    active,
    navigation,
  }: {
    active(): boolean;
    navigation?: PageNavigation | undefined;
  }) => {
    const state = useSyncExternalStore(session.subscribe, session.snapshot);
    useSyncExternalStore(agentSession.subscribe, agentSession.snapshot);
    const activeOrganization = useSyncExternalStore(
      organizations?.subscribe ?? noSubscription,
      () => organizations?.activeOrganization(),
    );
    const account = useAccountStatus(onboardingClient, session);
    const agentServer =
      agentSession.providerName !== session.providerName
        ? agentSession.providerName
        : undefined;
    const route =
      navigation?.target.kind === "settings"
        ? navigation.target.route
        : undefined;
    const createRequested =
      route?.version === 1 && route.params === "create-community";
    // An account that administers only some communities has the entry too.
    const administersCommunity = useAdministersCommunity(
      admin,
      state.status === "signed-in" ? state.account?.subject : undefined,
      state.status === "signed-in" && !state.account?.canAdministerOrganization,
    );
    const saved = useAgentsSnapshot(agentService);
    const linksServed = useSyncExternalStore(
      linksStore?.subscribe ?? noSubscription,
      () => linksStore?.available() ?? false,
    );
    const [communityOverview, setCommunityOverview] =
      useState<OverviewSnapshot>({ kind: "pending" });
    const [agentOverview, setAgentOverview] = useState<OverviewSnapshot>({
      kind: "pending",
    });
    return (
      <BuilderlabSettings
        key={navigation?.entryId}
        active={active}
        initialSection={createRequested ? "communities" : undefined}
        keepAccountVisible={state.status !== "signed-in"}
        onboarding={
          state.status === "signed-in" && account.status?.needsOrganization ? (
            <OrganizationOnboarding
              client={onboardingClient}
              status={account.status}
              suffix={communityHostSuffix(
                ctx.reflect.get("federatedIdentity")?.snapshot().authority
                  ?.communityHosts ?? [],
              )}
              onOpenCommunity={(host) => {
                ctx.communityJoin?.open(`wss://${host}`);
                // The account now has an organization.
                account.reload();
                void organizations?.refresh();
              }}
            />
          ) : undefined
        }
        summaries={{ communities: communityOverview, agents: agentOverview }}
        agentServer={agentServer}
        account={
          <Login
            notice
            showHeading={false}
            session={session}
            available={loginAvailable}
            unavailableReason={
              dev || browserLoginAvailable()
                ? unavailable
                : "Open the Colmenis desktop app to sign in with Builderlab."
            }
            active={active}
            openIdentity={openIdentity}
          />
        }
        communities={(back) => (
          <Communities
            initialCreate={
              createRequested && navigation?.position(CREATE_DISMISSED) !== true
            }
            onCreateClose={() => {
              if (createRequested)
                navigation?.savePosition(CREATE_DISMISSED, true);
            }}
            navigation={back}
            active={active}
            onOverview={setCommunityOverview}
          />
        )}
        organization={
          // A courtesy: the server decides on every request.
          state.status === "signed-in" &&
          (state.account?.canAdministerOrganization || administersCommunity)
            ? (back) => (
                <AdminPanel
                  key={state.account?.subject}
                  client={admin}
                  communities={adminCommunities}
                  preferredOrgId={activeOrganization}
                  navigation={back}
                  uploader={hostUploader()}
                  links={
                    linksServed
                      ? { client: linksClient, channelsOf }
                      : undefined
                  }
                />
              )
            : undefined
        }
        agents={
          <RemoteAgents
            client={agents}
            session={agentSession}
            signIn={
              agentSession.target ? (
                <Login
                  session={agentSession}
                  available={loginAvailable}
                  active={active}
                  showHeading={false}
                  openIdentity={openIdentity}
                />
              ) : undefined
            }
            active={active}
            onOverview={setAgentOverview}
            savedAgents={saved?.agents ?? []}
            openAgent={(pubkey) => {
              if (active() && ctx.agents.find(pubkey))
                void ctx.navigation.open(agentTarget(pubkey));
            }}
            showHeading={false}
            openAgents={() => {
              if (active())
                void ctx.navigation.open({
                  version: 1,
                  kind: "page",
                  pluginId: "colmenis.agents",
                  pageId: "agents",
                });
            }}
          />
        }
      />
    );
  };
  ctx.settingsCards.register({
    id: "login",
    title: "Builderlab",
    icon: BuilderlabLogoIcon,
    group: "Plugins",
    ...(nativeBuilderlab() && !unavailable
      ? {
          identityRow: ({ active }: { active(): boolean }) => (
            <BuilderlabIdentityRow
              session={session}
              active={active}
              openSettings={() => openSettings("block.builderlab/login")}
            />
          ),
        }
      : {}),
    component: Settings,
  });
};
