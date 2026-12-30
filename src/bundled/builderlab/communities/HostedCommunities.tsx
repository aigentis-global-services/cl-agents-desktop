import { defineMessages } from "react-intl";
import { plain } from "../../../i18n/descriptors";
import { activeIntl } from "../../../i18n/intl";
import { ManagementRow } from "../ManagementRow";
import { ManagementHeader } from "../BuilderlabSettings";
import type { OverviewObserver } from "../overview";
import { ManagementSection } from "../ManagementSection";
import communitiesHero from "../assets/communities-hero.png";
import { Tabs } from "../../../shared/design-system/ui/Tabs";
import { SearchField } from "../../../shared/design-system/ui/SearchField";
import { IconButton } from "../../../shared/design-system/ui/IconButton";
import { Tooltip } from "../../../shared/design-system/ui/Tooltip";
import {
  PopoverRoot,
  PopoverPopup,
} from "../../../shared/design-system/ui/Popover";
import {
  MenuRoot,
  MenuTrigger,
  MenuPopup,
  MenuItem,
  MenuIcon,
} from "../../../shared/design-system/ui/Menu";
import { SettingsGroup } from "../../../shared/design-system/ui/SettingsGroup";
import { Select } from "../../../shared/design-system/ui/Select";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { npubEncode } from "nostr-tools/nip19";
import { AlertDialog } from "../../../shared/design-system/ui/AlertDialog";
import { Button } from "../../../shared/design-system/ui/Button";
import { Checkbox } from "../../../shared/design-system/ui/Checkbox";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import {
  ArchiveIcon,
  ArrowSquareOutIcon,
  ArrowsClockwiseIcon,
  ArrowsLeftRightIcon,
  BoxArrowUpIcon,
  CheckCircleIcon,
  CheckIcon,
  CircleNotchIcon,
  GlobeIcon,
  DotsThreeIcon,
  SignOutIcon,
  TrashIcon,
  WarningCircleIcon,
} from "../../../shared/design-system/icons";
import {
  ApiFailure,
  boundKey,
  check,
  clearPendingDeletion,
  isDefinitiveDeletionRejection,
  makePendingDeletion,
  persistPendingDeletion,
  quota,
  quotaLimitMessage,
  readPendingDeletion,
  relayUrl,
  Unsupported,
  type Account,
  type AccountOrganization,
  type Api,
  type Community,
  type Identity,
  type PendingDeletion,
  type Quota,
} from "./api";
import { writeClipboardText } from "../../../shared/clipboard";
import { CommunityAddressField, useCommunityAddress } from "./CommunityAddress";

const messages = plain(
  defineMessages({
    refreshFailure: {
      id: "communities.hosted.refreshFailure",
      defaultMessage:
        "The change was saved, but the list could not be refreshed.",
    },
    refreshFailed: {
      id: "communities.hosted.refreshFailed",
      defaultMessage:
        "The change was saved, but the list could not be refreshed. {reason} Use Refresh to try again.",
    },
    unavailable: {
      id: "communities.hosted.unavailable",
      defaultMessage: "Unavailable",
    },
    noOrganization: {
      id: "communities.hosted.noOrganization",
      defaultMessage:
        "Only owners and admins of an organization with room for more communities can create one.",
    },
    deletionStopped: {
      id: "communities.hosted.deletionStopped",
      defaultMessage:
        "Deletion of {host} stopped. This community is not being deleted.",
    },
    statusCheckFailed: {
      id: "communities.hosted.statusCheckFailed",
      defaultMessage: "Couldn't check deletion status.",
    },
    deletionStarted: {
      id: "communities.hosted.deletionStarted",
      defaultMessage: "Deletion started",
    },
    requestMismatch: {
      id: "communities.hosted.requestMismatch",
      defaultMessage:
        "This deletion request no longer matches the current account. Sign in with the original account to check its status.",
    },
    deletionUnavailable: {
      id: "communities.hosted.deletionUnavailable",
      defaultMessage: "Community deletion is no longer available.",
    },
    refresh: {
      id: "communities.hosted.refresh",
      defaultMessage: "Refresh",
    },
    connectedTip: {
      id: "communities.hosted.connectedTip",
      defaultMessage:
        "This Builderlab account is connected to this device’s Colmenis identity.",
    },
    connectedLabel: {
      id: "communities.hosted.connectedLabel",
      defaultMessage: "Colmenis identity connected",
    },
    bindFailed: {
      id: "communities.hosted.bindFailed",
      defaultMessage: "Could not connect the Colmenis identity.",
    },
    identityLoadFailed: {
      id: "communities.hosted.identityLoadFailed",
      defaultMessage: "Could not load the connected Colmenis identity.",
    },
    listLoadFailed: {
      id: "communities.hosted.listLoadFailed",
      defaultMessage: "Could not load communities.",
    },
    unbindFailed: {
      id: "communities.hosted.unbindFailed",
      defaultMessage:
        "Could not release the previously connected Colmenis identity.",
    },
    unarchiveFailed: {
      id: "communities.hosted.unarchiveFailed",
      defaultMessage: "Could not unarchive the community.",
    },
    archiveFailed: {
      id: "communities.hosted.archiveFailed",
      defaultMessage: "Could not archive the community.",
    },
    createFailed: {
      id: "communities.hosted.createFailed",
      defaultMessage: "Could not create the community.",
    },
    availabilityFailed: {
      id: "communities.hosted.availabilityFailed",
      defaultMessage: "Could not check that address.",
    },
    transferFailed: {
      id: "communities.hosted.transferFailed",
      defaultMessage: "Could not transfer ownership.",
    },
    untitled: {
      id: "communities.hosted.untitled",
      defaultMessage: "Untitled",
    },
    account: {
      id: "communities.hosted.account",
      defaultMessage: "Account",
    },
    builderlabAccount: {
      id: "communities.hosted.builderlabAccount",
      defaultMessage: "Builderlab account",
    },
    signOut: {
      id: "communities.hosted.signOut",
      defaultMessage: "Sign out",
    },
    linkTitle: {
      id: "communities.hosted.linkTitle",
      defaultMessage: "Link this account to your Colmenis identity",
    },
    linkSubtitle: {
      id: "communities.hosted.linkSubtitle",
      defaultMessage:
        "This Builderlab account isn’t linked to a Colmenis identity yet. Connect this device’s key to create and own communities under it — Colmenis signs a one-time challenge locally. Connecting shares the signed proof and your public identity.",
    },
    connectIdentity: {
      id: "communities.hosted.connectIdentity",
      defaultMessage: "Connect Colmenis identity",
    },
    checkingIdentity: {
      id: "communities.hosted.checkingIdentity",
      defaultMessage: "Checking this device’s Colmenis identity…",
    },
    cannotReadIdentity: {
      id: "communities.hosted.cannotReadIdentity",
      defaultMessage:
        "Could not read this device’s Colmenis identity, so community actions are paused.",
    },
    tryAgain: {
      id: "communities.hosted.tryAgain",
      defaultMessage: "Try again",
    },
    mismatchLabel: {
      id: "communities.hosted.mismatchLabel",
      defaultMessage: "Identity mismatch",
    },
    mismatchTitle: {
      id: "communities.hosted.mismatchTitle",
      defaultMessage:
        "This account is connected to a different Colmenis identity",
    },
    mismatchBody: {
      id: "communities.hosted.mismatchBody",
      defaultMessage:
        "Your Builderlab account is linked to another Colmenis key. Creating communities and copying addresses are paused until the identities match. To keep the account’s key, sign in to Colmenis on this device with that key instead of switching.",
    },
    accountUses: {
      id: "communities.hosted.accountUses",
      defaultMessage: "Account uses",
    },
    thisDevice: {
      id: "communities.hosted.thisDevice",
      defaultMessage: "This device",
    },
    switchTitle: {
      id: "communities.hosted.switchTitle",
      defaultMessage: "Switch to this device’s identity?",
    },
    switchBody: {
      id: "communities.hosted.switchBody",
      defaultMessage:
        "The key your account uses now will be permanently unlinked. It can never be linked to a Builderlab account again. If this device’s key was unlinked before, Builderlab refuses it too, and your account is left with no key.",
    },
    switchAction: {
      id: "communities.hosted.switchAction",
      defaultMessage: "Switch identity",
    },
    switchButton: {
      id: "communities.hosted.switchButton",
      defaultMessage: "Switch to this device’s identity",
    },
    communities: {
      id: "communities.hosted.communities",
      defaultMessage: "Communities",
    },
    createCommunity: {
      id: "communities.hosted.createCommunity",
      defaultMessage: "Create community",
    },
    create: {
      id: "communities.hosted.create",
      defaultMessage: "Create",
    },
    factIdentity: {
      id: "communities.hosted.factIdentity",
      defaultMessage: "Colmenis identity",
    },
    needsAttention: {
      id: "communities.hosted.needsAttention",
      defaultMessage: "Needs attention",
    },
    connected: {
      id: "communities.hosted.connected",
      defaultMessage: "Connected",
    },
    notConnected: {
      id: "communities.hosted.notConnected",
      defaultMessage: "Not connected",
    },
    checkingSignIn: {
      id: "communities.hosted.checkingSignIn",
      defaultMessage: "Checking sign-in…",
    },
    signInTitle: {
      id: "communities.hosted.signInTitle",
      defaultMessage: "Sign in to manage hosted communities",
    },
    signInBody: {
      id: "communities.hosted.signInBody",
      defaultMessage:
        "Sign in through your browser to manage Builderlab hosting. The rest of Colmenis works without a Builderlab account.",
    },
    signInWith: {
      id: "communities.hosted.signInWith",
      defaultMessage: "Sign in with Builderlab",
    },
    cancel: {
      id: "communities.hosted.cancel",
      defaultMessage: "Cancel",
    },
    unknownStatus: {
      id: "communities.hosted.unknownStatus",
      defaultMessage: "Deletion status is unknown",
    },
    unknownBody: {
      id: "communities.hosted.unknownBody",
      defaultMessage:
        "Colmenis will not check automatically. Use Check deletion status when deletion is available. This resends the same request UUID, which may admit the original intent; a failed check does not prove the earlier request was never accepted.",
    },
    unknownContact: {
      id: "communities.hosted.unknownContact",
      defaultMessage:
        "If this remains uncertain, contact support and include this Request UUID:",
    },
    checkStatus: {
      id: "communities.hosted.checkStatus",
      defaultMessage: "Check deletion status",
    },
    deletionOff: {
      id: "communities.hosted.deletionOff",
      defaultMessage:
        "Community deletion is unavailable right now, so this request can't be checked. It stays saved on this device.",
    },
    blockedHere: {
      id: "communities.hosted.blockedHere",
      defaultMessage:
        "This identity has a deletion request saved from a different app address on this device. It can't be checked here, so contact support before starting another deletion.",
    },
    blockedOther: {
      id: "communities.hosted.blockedOther",
      defaultMessage:
        "A deletion request from {npub} is still pending on this device. Switch to that Colmenis identity and use Check deletion status before starting another deletion here. If you no longer have that identity, contact support.",
    },
    statusLabel: {
      id: "communities.hosted.statusLabel",
      defaultMessage: "Community status",
    },
    searchLabel: {
      id: "communities.hosted.searchLabel",
      defaultMessage: "Search communities",
    },
    search: {
      id: "communities.hosted.search",
      defaultMessage: "Search",
    },
    active: {
      id: "communities.hosted.active",
      defaultMessage: "Active",
    },
    archived: {
      id: "communities.hosted.archived",
      defaultMessage: "Archived",
    },
    noMatch: {
      id: "communities.hosted.noMatch",
      defaultMessage: "No communities match your search.",
    },
    noArchived: {
      id: "communities.hosted.noArchived",
      defaultMessage: "No archived communities.",
    },
    noActive: {
      id: "communities.hosted.noActive",
      defaultMessage: "No active communities.",
    },
    activeCommunities: {
      id: "communities.hosted.activeCommunities",
      defaultMessage: "Active communities",
    },
    archivedCommunities: {
      id: "communities.hosted.archivedCommunities",
      defaultMessage: "Archived communities",
    },
    hosted: {
      id: "communities.hosted.hosted",
      defaultMessage: "Hosted community",
    },
    archivedStatus: {
      id: "communities.hosted.archivedStatus",
      defaultMessage: "Archived",
    },
    moreActions: {
      id: "communities.hosted.moreActions",
      defaultMessage: "More actions for {name}",
    },
    copyAddress: {
      id: "communities.hosted.copyAddress",
      defaultMessage: "Copy address",
    },
    unarchiveTitle: {
      id: "communities.hosted.unarchiveTitle",
      defaultMessage: "Unarchive {name}?",
    },
    unarchiveBody: {
      id: "communities.hosted.unarchiveBody",
      defaultMessage:
        "This address will become connectable again. Connections closed during archival will not reconnect automatically.",
    },
    unarchive: {
      id: "communities.hosted.unarchive",
      defaultMessage: "Unarchive",
    },
    delete: {
      id: "communities.hosted.delete",
      defaultMessage: "Delete",
    },
    transferOwnership: {
      id: "communities.hosted.transferOwnership",
      defaultMessage: "Transfer ownership",
    },
    archiveTitle: {
      id: "communities.hosted.archiveTitle",
      defaultMessage: "Archive {name}?",
    },
    archiveBody: {
      id: "communities.hosted.archiveBody",
      defaultMessage:
        "New and existing connections stop and the address stays reserved. Archiving can’t be undone from here without unarchiving, and the community keeps counting toward your quota — it isn’t deleted.",
    },
    archive: {
      id: "communities.hosted.archive",
      defaultMessage: "Archive",
    },
    addressLabel: {
      id: "communities.hosted.addressLabel",
      defaultMessage: "Community address",
    },
    addressCopied: {
      id: "communities.hosted.addressCopied",
      defaultMessage:
        "Address copied. To join, open the community picker and choose Join a community.",
    },
    copyFailed: {
      id: "communities.hosted.copyFailed",
      defaultMessage:
        "Couldn’t copy the address. Copy it manually, then open the community picker and choose Join a community:",
    },
    copyAgain: {
      id: "communities.hosted.copyAgain",
      defaultMessage: "Try copying again",
    },
    quotaUsed: {
      id: "communities.hosted.quotaUsed",
      defaultMessage: "{used} of {limit} communities used",
    },
    tryAgainPeriod: {
      id: "communities.hosted.tryAgainPeriod",
      defaultMessage: "Try again.",
    },
    notSentPending: {
      id: "communities.hosted.notSentPending",
      defaultMessage:
        "Deletion was not sent. This identity already has a pending deletion request. Use Check deletion status.",
    },
    notSentOtherApp: {
      id: "communities.hosted.notSentOtherApp",
      defaultMessage:
        "Deletion was not sent. This identity has a deletion request saved from a different app address on this device. Contact support before starting another deletion.",
    },
    notSentOtherIdentity: {
      id: "communities.hosted.notSentOtherIdentity",
      defaultMessage:
        "Deletion was not sent. A deletion request from {npub} is already pending on this device.",
    },
    notSentRecord: {
      id: "communities.hosted.notSentRecord",
      defaultMessage:
        "Deletion was not sent because its recovery record could not be saved.",
    },
    thisCommunity: {
      id: "communities.hosted.thisCommunity",
      defaultMessage: "this community",
    },
    recipientLimit: {
      id: "communities.hosted.recipientLimit",
      defaultMessage: "The recipient has reached their community limit.",
    },
    deleteTitle: {
      id: "communities.hosted.deleteTitle",
      defaultMessage: "Permanently delete {name}?",
    },
    deleteDescription: {
      id: "communities.hosted.deleteDescription",
      defaultMessage: "This starts an irreversible deletion.",
    },
    startDeletion: {
      id: "communities.hosted.startDeletion",
      defaultMessage: "Start deletion",
    },
    deleteWarning: {
      id: "communities.hosted.deleteWarning",
      defaultMessage:
        "This request cannot be canceled by an owner. All community content will be deleted eventually, the host stays permanently reserved, and your quota slot is released only after logical cleanup finishes.",
    },
    typeHost: {
      id: "communities.hosted.typeHost",
      defaultMessage: "Type the exact host",
    },
    acknowledge: {
      id: "communities.hosted.acknowledge",
      defaultMessage:
        "I understand this cannot be canceled and deletion continues after acceptance.",
    },
    chooseOrgAddress: {
      id: "communities.hosted.chooseOrgAddress",
      defaultMessage: "Choose the organization and the community’s address.",
    },
    chooseAddress: {
      id: "communities.hosted.chooseAddress",
      defaultMessage: "Choose your community’s address.",
    },
    organization: {
      id: "communities.hosted.organization",
      defaultMessage: "Organization",
    },
    hostAvailable: {
      id: "communities.hosted.hostAvailable",
      defaultMessage: "{host} is available.",
    },
    transferDescription: {
      id: "communities.hosted.transferDescription",
      defaultMessage:
        "Transfer {name} to another person. You become a regular member. The recipient needs a connected Colmenis identity first, and this can’t be undone.",
    },
    recipient: {
      id: "communities.hosted.recipient",
      defaultMessage: "Recipient npub",
    },
    invalidNpub: {
      id: "communities.hosted.invalidNpub",
      defaultMessage: "Enter a valid npub that starts with npub1.",
    },
  }),
);

const card = "mt-6 rounded-xl border border-default p-5";
const sectionClassName = "mt-section-gap";
const refreshFailure = () =>
  activeIntl().formatMessage(messages.refreshFailure);
const npub = (hex?: string | null) =>
  hex ? npubEncode(hex) : activeIntl().formatMessage(messages.unavailable);
/** The longest community slug of an organization (contract §6). */
const MAX_ORGANIZATION_SLUG = 32;
const message = (reason: unknown) =>
  reason instanceof Error ? reason.message : String(reason);
type Confirm = {
  title: string;
  description: string;
  action: string;
  /** Both start on Cancel; permanent also shows the action in red. */
  caution?: "permanent" | "guarded";
  run(): Promise<void>;
};

export function HostedCommunities({
  api,
  active,
  join,
  sharedSignIn = false,
  onOverview,
  navigation,
  initialCreate = false,
  onCreateClose,
}: {
  api: Api;
  active(): boolean;
  /** Opens the app's join dialog on a community this account just created;
   * false when it cannot, and the address is handed off instead. */
  join?: ((address: string) => boolean) | undefined;
  /** The surrounding page owns sign-in, sign-out and the account row. */
  sharedSignIn?: boolean;
  onOverview?: OverviewObserver;
  navigation?: ReactNode;
  /** Picker entry opens the existing form once the account checks complete. */
  initialCreate?: boolean;
  /** Explicit dismissal or completion retires the caller's creation intent. */
  onCreateClose?: (() => void) | undefined;
}) {
  const intl = activeIntl();
  const activeRef = useRef(active);
  activeRef.current = active;
  const [auth, setAuth] = useState<Account | null>();
  const [identity, setIdentity] = useState<Identity | null>(null);
  const [identityLoadFailed, setIdentityLoadFailed] = useState(false);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [listTab, setListTab] = useState<"active" | "archived">("active");
  const [listQuery, setListQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(initialCreate);
  const needle = listQuery.trim().toLowerCase();
  const [quotaState, setQuotaState] = useState<Quota | null>(null);
  // This device's key: undefined while loading, null when it could not be read.
  const [local, setLocal] = useState<string | null>();
  const [unsupported, setUnsupported] = useState("");
  const [action, setAction] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const proceed = useRef<HTMLButtonElement>(null);
  const [transfer, setTransfer] = useState<Community | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Community | null>(null);
  const [pendingDeletion, setPendingDeletion] =
    useState<PendingDeletion | null>(null);
  const [blockedOwner, setBlockedOwner] = useState<string | null>(null);
  const [deletionNotice, setDeletionNotice] = useState("");
  // The last address handed off for joining, and whether the clipboard took it.
  const [handoff, setHandoff] = useState<{
    url: string;
    copied: boolean;
  } | null>(null);
  const handoffOwner = useRef(0);
  const rowActions = useRef(new Map<string, HTMLElement>());
  const createTrigger = useRef<HTMLButtonElement>(null);
  const loginAbort = useRef<AbortController | null>(null);
  // Bumped by every operation and unmount; a read applies only if none happened since it began.
  const generation = useRef(0);
  const actionOwner = useRef(0);
  const acceptedDeletions = useRef(new Map<string, PendingDeletion>());
  const loadedOwner = useRef<string | null | undefined>(undefined);
  // One idempotency key per organization and slug, kept until that create
  // succeeds, so a retry after a lost reply cannot create twice.
  const createKeys = useRef(new Map<string, string>());

  const load = useCallback(
    async (reconcileAccepted = false) => {
      const at = generation.current;
      const [current, list] = await Promise.all([
        api.call("identity"),
        api.call("list"),
      ]);
      if (at !== generation.current) return null;
      // A setup-needed mapping is the connect state. An upstream unauthorized
      // response may also be an expired session (browser-host/builderlab.mjs forwards it).
      if (
        current.error?.code === "unauthorized" ||
        list.error?.code === "unauthorized"
      ) {
        setIdentityLoadFailed(true);
        setIdentity(null);
        setCommunities([]);
        setQuotaState(null);
        setLoaded(false);
        setPendingDeletion(null);
        setBlockedOwner(null);
        setDeletionNotice("");
      }
      if (!current.error?.setup_needed)
        check(current, activeIntl().formatMessage(messages.identityLoadFailed));
      if (!list.error?.setup_needed)
        check(list, activeIntl().formatMessage(messages.listLoadFailed));
      setIdentityLoadFailed(false);
      const nextIdentity = current.identity ?? null;
      const nextOwner = boundKey(nextIdentity);
      if (
        loadedOwner.current !== undefined &&
        loadedOwner.current !== nextOwner
      ) {
        acceptedDeletions.current.clear();
        setDeletionNotice("");
      }
      loadedOwner.current = nextOwner;
      const stored = readPendingDeletion();
      setBlockedOwner(
        stored &&
          (stored.owner_pubkey !== nextOwner ||
            stored.backend_origin !== api.origin())
          ? stored.owner_pubkey
          : null,
      );
      setPendingDeletion(
        stored?.owner_pubkey === nextOwner &&
          stored.backend_origin === api.origin()
          ? stored
          : null,
      );
      const listed = list.communities ?? [];
      if (
        reconcileAccepted &&
        nextOwner &&
        listed.some((community) =>
          acceptedDeletions.current.has(community.id ?? ""),
        )
      ) {
        const currentAuth = await api.getAuth().catch(() => null);
        if (at !== generation.current || !activeRef.current()) return null;
        if (currentAuth?.capabilities?.can_delete_colmenis_communities === true)
          for (const community of listed) {
            if (at !== generation.current || !activeRef.current()) return null;
            const accepted = acceptedDeletions.current.get(community.id ?? "");
            if (!accepted || accepted.owner_pubkey !== nextOwner) continue;
            try {
              await api.admitDeletion(accepted.request, "recovery");
            } catch (reason) {
              if (
                at === generation.current &&
                activeRef.current() &&
                acceptedDeletions.current.get(accepted.request.community_id) ===
                  accepted
              ) {
                if (
                  reason instanceof ApiFailure &&
                  reason.code === "deletion_aborted"
                ) {
                  acceptedDeletions.current.delete(
                    accepted.request.community_id,
                  );
                  if (acceptedDeletions.current.size === 0)
                    setDeletionNotice("");
                  setError(
                    activeIntl().formatMessage(messages.deletionStopped, {
                      host: accepted.request.host,
                    }),
                  );
                } else
                  setError(
                    activeIntl().formatMessage(messages.statusCheckFailed),
                  );
              }
            }
            if (at !== generation.current || !activeRef.current()) return null;
          }
      }
      const nextCommunities = listed.filter(
        (community) =>
          !community.id || !acceptedDeletions.current.has(community.id),
      );
      const nextQuota = quota(list);
      setIdentity(nextIdentity);
      setCommunities(nextCommunities);
      setQuotaState(nextQuota);
      setLoaded(true);
      return { identity: nextIdentity, communities: nextCommunities };
    },
    [api],
  );

  const markDeletionAccepted = useCallback(
    (pending: PendingDeletion, at: number) => {
      if (at !== generation.current || !activeRef.current()) return false;
      clearPendingDeletion(pending);
      acceptedDeletions.current.set(pending.request.community_id, pending);
      setPendingDeletion(null);
      setCommunities((list) =>
        list.filter((item) => item.id !== pending.request.community_id),
      );
      setDeletionNotice(activeIntl().formatMessage(messages.deletionStarted));
      setError("");
      return true;
    },
    [],
  );

  const localRead = useRef(0);
  const loadLocal = useCallback(() => {
    const at = ++localRead.current;
    setLocal(undefined);
    void api
      .localKey()
      .then((key) => at === localRead.current && setLocal(key));
  }, [api]);

  useEffect(() => {
    const at = ++generation.current;
    loadLocal();
    void api
      .getAuth()
      .then((next) => {
        if (at !== generation.current) return;
        setAuth(next);
        if (next)
          return load().catch(
            (reason) => at === generation.current && setError(message(reason)),
          );
      })
      .catch((reason) => {
        if (at !== generation.current) return;
        setAuth(null);
        if (reason instanceof Unsupported) setUnsupported(reason.message);
        else setError(message(reason));
      });
    return () => {
      generation.current++;
      loginAbort.current?.abort();
    };
  }, [api, load, loadLocal]);

  /** Runs one account operation at a time; resolves whether it succeeded. */
  async function run(label: string, operation: () => Promise<unknown>) {
    if (!activeRef.current()) return false;
    const at = ++generation.current;
    const owner = ++actionOwner.current;
    setAction(label);
    setError("");
    try {
      await operation();
      return true;
    } catch (reason) {
      if (at === generation.current) setError(message(reason));
      return false;
    } finally {
      if (owner === actionOwner.current) setAction(null);
    }
  }
  const copy = async (url: string) => {
    // A retired card must not start a clipboard write.
    if (!activeRef.current()) return;
    const at = handoffOwner.current;
    const copied = await Promise.resolve()
      .then(() => writeClipboardText(url))
      .then(
        () => true,
        () => false,
      );
    if (at === handoffOwner.current) setHandoff({ url, copied });
  };
  /** Refreshes after a confirmed write; a failed read must not present the write as failed. */
  const settle = () => {
    const at = generation.current;
    return load().catch(
      (reason) =>
        at === generation.current &&
        setError(
          activeIntl().formatMessage(messages.refreshFailed, {
            reason: message(reason),
          }),
        ),
    );
  };
  const settleDeletion = async (
    pending: PendingDeletion,
    at: number,
    operation: () => Promise<unknown>,
  ) => {
    try {
      await operation();
      if (!markDeletionAccepted(pending, at)) return false;
      await settle();
      return true;
    } catch (reason) {
      if (at !== generation.current || !activeRef.current()) return false;
      if (
        (reason instanceof ApiFailure && reason.code === "deletion_aborted") ||
        isDefinitiveDeletionRejection(reason)
      ) {
        clearPendingDeletion(pending);
        setPendingDeletion(null);
        if (reason instanceof ApiFailure && reason.code === "deletion_aborted")
          await load().catch(() => undefined);
      } else setPendingDeletion(pending);
      throw reason;
    }
  };
  const checkPendingDeletion = (pending: PendingDeletion) =>
    run("delete", async () => {
      const at = generation.current;
      const snapshot = await load();
      if (at !== generation.current || !activeRef.current()) return;
      const currentAuth = await api.getAuth();
      if (at !== generation.current || !activeRef.current()) return;
      const stored = readPendingDeletion();
      if (
        !snapshot ||
        !stored ||
        JSON.stringify(stored) !== JSON.stringify(pending) ||
        stored.backend_origin !== api.origin() ||
        boundKey(snapshot.identity) !== pending.owner_pubkey
      )
        throw new Error(activeIntl().formatMessage(messages.requestMismatch));
      setAuth(currentAuth);
      if (currentAuth?.capabilities?.can_delete_colmenis_communities !== true)
        throw new Error(
          activeIntl().formatMessage(messages.deletionUnavailable),
        );
      await settleDeletion(pending, at, () =>
        api.admitDeletion(pending.request, "recovery"),
      );
    });
  /** Retries a failed account check; the surrounding page keeps the shared session. */
  const retryAuth = () =>
    run("retry", async () => {
      const at = generation.current;
      const next = await api.getAuth();
      if (at !== generation.current || !activeRef.current()) return;
      setAuth(next);
      if (next) await load();
    });
  const busy = action !== null;
  const refreshAction = (
    <IconButton
      variant="ghost"
      size="sm"
      aria-label={intl.formatMessage(messages.refresh)}
      title={intl.formatMessage(messages.refresh)}
      icon={<ArrowsClockwiseIcon aria-hidden="true" />}
      loading={action === "refresh"}
      disabled={busy}
      onClick={() => void run("refresh", () => load(true))}
    />
  );
  const focusRead = useRef(false);
  const refreshOnFocus = useEffectEvent(() => {
    if (
      !activeRef.current() ||
      !auth ||
      busy ||
      focusRead.current ||
      createOpen ||
      confirm ||
      transfer ||
      deleteTarget
    )
      return;
    const at = generation.current;
    focusRead.current = true;
    void load()
      .then(
        (snapshot) => {
          if (snapshot && at === generation.current)
            setError((current) =>
              !loaded || current.startsWith(refreshFailure()) ? "" : current,
            );
        },
        (reason) => {
          if (
            at === generation.current &&
            (!loaded ||
              (reason instanceof ApiFailure && reason.code === "unauthorized"))
          )
            setError(message(reason));
        },
      )
      .finally(() => {
        focusRead.current = false;
      });
  });
  useEffect(() => {
    window.addEventListener("focus", refreshOnFocus);
    return () => window.removeEventListener("focus", refreshOnFocus);
  }, []);
  // Repeated inside open dialogs, whose modal backdrop hides the page copy.
  const failure = error && (
    <p role="alert" className="error flex items-start gap-2 break-words">
      <WarningCircleIcon
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      />
      <span className="min-w-0 wrap-anywhere">{error}</span>
    </p>
  );
  const bound = boundKey(identity);
  // Without a usable bound key, the account cannot prove which identity it acts for.
  const mismatch =
    Boolean(identity) && (!bound || (Boolean(local) && bound !== local));
  // Acting requires this device's key to be known and to match the account's.
  const ready = bound !== null && bound === local;
  const connected = Boolean(auth) && ready && !identityLoadFailed;
  const connectedMark = connected ? (
    <Tooltip content={intl.formatMessage(messages.connectedTip)}>
      <span
        // biome-ignore lint/a11y/noNoninteractiveTabindex: keyboard users need the connection description too.
        tabIndex={0}
        role="img"
        aria-label={intl.formatMessage(messages.connectedLabel)}
        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-affordance-success"
      >
        <CheckIcon size={16} aria-hidden="true" color="var(--icon-success)" />
      </span>
    </Tooltip>
  ) : null;
  const deletionEnabled =
    auth?.capabilities?.can_delete_colmenis_communities === true;
  // A handoff belongs to the bound identity: whenever it changes, by a local
  // action or a refresh, drop the handoff and any clipboard result in flight.
  // Layout effect, so a stale handoff is never painted beside the new identity.
  // biome-ignore lint/correctness/useExhaustiveDependencies: bound is the trigger.
  useLayoutEffect(() => {
    handoffOwner.current++;
    setHandoff(null);
  }, [bound]);
  // Joining guidance is never offered for an address the card knows is archived,
  // including a clipboard result that lands after the archive.
  const shown =
    handoff &&
    !communities.some(
      (item) => item.archived_at && relayUrl(item) === handoff.url,
    )
      ? handoff
      : null;

  const bind = async () => {
    const reply = check(
      await api.call("bind"),
      intl.formatMessage(messages.bindFailed),
    );
    setIdentity(reply.identity ?? null);
    await settle();
  };

  useLayoutEffect(() => {
    if (!activeRef.current() || !onOverview) return;
    if (auth === undefined) return onOverview({ kind: "pending" });
    if (!auth)
      return onOverview({ kind: error || unsupported ? "failed" : "empty" });
    if (!loaded) return onOverview({ kind: error ? "failed" : "pending" });
    const own = (community: Community) =>
      community.owner_pubkey === bound ? 0 : 1;
    const created = (community: Community) =>
      Date.parse(community.created_at ?? "") || 0;
    const shown = communities
      .filter((community) => !community.archived_at)
      .sort((a, b) => own(a) - own(b) || created(b) - created(a));
    onOverview(
      shown.length
        ? {
            kind: "filled",
            items: shown.map((community, index) => ({
              key: community.id ?? String(index),
              label:
                community.name ?? activeIntl().formatMessage(messages.untitled),
            })),
          }
        : { kind: "empty" },
    );
  }, [onOverview, auth, error, unsupported, loaded, communities, bound]);
  const mutate = async (
    kind: "archive" | "unarchive",
    community: Community,
    fallback: string,
  ) => {
    const reply = await api.call(kind, { community_id: community.id ?? "" });
    const archivedAt = reply.community?.archived_at;
    const done = kind === "archive" ? Boolean(archivedAt) : archivedAt === null;
    if (!done) check(reply, fallback);
    // Apply the confirmed state now, so a failed refresh cannot leave the row's old actions.
    if (done)
      setCommunities((list) =>
        list.map((item) =>
          item.id === community.id
            ? { ...item, archived_at: archivedAt ?? null }
            : item,
        ),
      );
    await settle();
  };

  const identityControls = auth ? (
    <>
      {!sharedSignIn && (
        <InlineHeader title={intl.formatMessage(messages.account)} />
      )}
      <SettingsGroup layout="form">
        {!sharedSignIn && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="m-0 text-label">
                {auth.name ||
                  auth.email ||
                  intl.formatMessage(messages.builderlabAccount)}
              </p>
              {auth.name && auth.email && (
                <p className="m-0 text-body-sm text-muted">{auth.email}</p>
              )}
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() =>
                void run("sign-out", async () => {
                  await api.signOut();
                  setPendingDeletion(null);
                  setAuth(null);
                  setIdentity(null);
                  setCommunities([]);
                  setQuotaState(null);
                  setLoaded(false);
                })
              }
            >
              <SignOutIcon aria-hidden="true" />{" "}
              {intl.formatMessage(messages.signOut)}
            </Button>
          </div>
        )}
        {!identity ? (
          identityLoadFailed ? null : (
            <div className="space-y-3">
              <InlineHeader
                title={intl.formatMessage(messages.linkTitle)}
                subtitle={intl.formatMessage(messages.linkSubtitle)}
              />
              <Button
                variant="primary"
                loading={action === "bind"}
                disabled={busy}
                onClick={() => void run("bind", bind)}
              >
                {" "}
                {intl.formatMessage(messages.connectIdentity)}
              </Button>
            </div>
          )
        ) : local === undefined && bound ? (
          <p role="status" className="space-y-3">
            {" "}
            {intl.formatMessage(messages.checkingIdentity)}
          </p>
        ) : local === null && bound ? (
          <div className="space-y-3">
            <p role="alert" className="error m-0">
              {" "}
              {intl.formatMessage(messages.cannotReadIdentity)}
            </p>
            <div className="mt-3">
              <Button onClick={loadLocal}>
                {intl.formatMessage(messages.tryAgain)}
              </Button>
            </div>
          </div>
        ) : mismatch ? (
          <section
            className="space-y-3"
            aria-label={intl.formatMessage(messages.mismatchLabel)}
          >
            <InlineHeader
              icon={<WarningCircleIcon size={16} aria-hidden="true" />}
              title={intl.formatMessage(messages.mismatchTitle)}
            />
            <p className="text-body-sm text-muted">
              {" "}
              {intl.formatMessage(messages.mismatchBody)}
            </p>
            <dl className="text-body-sm">
              <dt className="text-muted">
                {intl.formatMessage(messages.accountUses)}
              </dt>
              <dd className="m-0 break-all font-mono">{npub(bound)}</dd>
              <dt className="mt-2 text-muted">
                {intl.formatMessage(messages.thisDevice)}
              </dt>
              <dd className="m-0 break-all font-mono">{npub(local)}</dd>
            </dl>
            <Button
              variant="primary"
              disabled={busy || !local}
              onClick={() =>
                setConfirm({
                  title: intl.formatMessage(messages.switchTitle),
                  // kgoose revokes an unlinked key: binding it again answers 409.
                  // The client can't tell whether this device's key already was.
                  description: intl.formatMessage(messages.switchBody),
                  action: intl.formatMessage(messages.switchAction),
                  caution: "permanent",
                  run: async () => {
                    check(
                      await api.call("unbind"),
                      intl.formatMessage(messages.unbindFailed),
                    );
                    setPendingDeletion(null);
                    // Unbound is a valid resting state; Connect recovers it.
                    setIdentity(null);
                    // The unlink is done: retire its confirmation so a
                    // failed bind is never retried by unlinking again.
                    setConfirm(null);
                    if (activeRef.current()) await bind();
                  },
                })
              }
            >
              {" "}
              {intl.formatMessage(messages.switchButton)}
            </Button>
          </section>
        ) : sharedSignIn ? null : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="m-0 flex min-w-0 flex-wrap items-center gap-2 text-body-sm">
              <CheckCircleIcon size={16} aria-hidden="true" />{" "}
              {intl.formatMessage(messages.connectedLabel)}{" "}
              <span className="break-all font-mono text-muted">
                {npub(bound)}
              </span>
            </p>
          </div>
        )}
      </SettingsGroup>
    </>
  ) : null;

  // With the organization model (D51, D63) `me` lists the account's
  // organizations, and a community is created inside one the account owns or
  // administers; without it, by name under the account's own quota.
  const organizationModel = auth?.organizations !== undefined;
  const creatable =
    auth?.organizations?.filter(
      (organization) => organization.canCreateCommunities,
    ) ?? [];
  const createRefusal = organizationModel
    ? creatable.length === 0
      ? intl.formatMessage(messages.noOrganization)
      : null
    : quotaState?.canCreate === false
      ? quotaLimitMessage(quotaState.limit)
      : null;

  return (
    <section
      aria-busy={busy}
      aria-labelledby="hosted-communities-title"
      onKeyDown={(event) => {
        // The hint leaves focus on its action, outside the popup's key handler.
        if (shown && event.key === "Escape" && !event.nativeEvent.isComposing) {
          event.preventDefault();
          event.stopPropagation();
          setHandoff(null);
        }
      }}
    >
      <ManagementHeader
        navigation={navigation}
        id="hosted-communities-title"
        title={intl.formatMessage(messages.communities)}
        align="end"
        actions={
          <Button
            ref={createTrigger}
            variant="prominent"
            aria-label={intl.formatMessage(messages.createCommunity)}
            disabled={!auth || !ready || busy || createRefusal !== null}
            onClick={() => {
              if (activeRef.current()) setCreateOpen(true);
            }}
          >
            {" "}
            {intl.formatMessage(messages.create)}
          </Button>
        }
      />
      <ManagementSection
        hero={communitiesHero}
        facts={[
          ...(connected
            ? []
            : [
                {
                  label: intl.formatMessage(messages.factIdentity),
                  value:
                    auth === undefined || (auth && local === undefined)
                      ? "…"
                      : error || mismatch || identityLoadFailed
                        ? intl.formatMessage(messages.needsAttention)
                        : ready
                          ? intl.formatMessage(messages.connected)
                          : intl.formatMessage(messages.notConnected),
                },
              ]),
        ]}
        aside={
          (!sharedSignIn || !ready || createRefusal !== null) && (
            <>
              {(!sharedSignIn || !ready) && identityControls}
              {createRefusal !== null && (
                <p className="text-body-sm text-subtle">{createRefusal}</p>
              )}
            </>
          )
        }
      >
        {auth && communities.length === 0 && (
          <div className="flex items-center justify-end gap-2">
            {refreshAction}
            {connectedMark}
          </div>
        )}
        {!createOpen && failure}
        {unsupported ? (
          <p className={`${sectionClassName} text-body-sm text-muted`}>
            {unsupported}
          </p>
        ) : auth === undefined ? (
          <p
            role="status"
            className="flex items-center gap-2 text-body-sm text-muted"
          >
            <CircleNotchIcon
              size={16}
              aria-hidden="true"
              className="motion-safe:animate-spin"
            />{" "}
            {intl.formatMessage(messages.checkingSignIn)}
          </p>
        ) : !auth ? (
          sharedSignIn ? (
            <div className="mt-3">
              <Button
                loading={action === "retry"}
                disabled={busy}
                onClick={() => void retryAuth()}
              >
                {" "}
                {intl.formatMessage(messages.tryAgain)}
              </Button>
            </div>
          ) : (
            <EmptyState
              icon={<GlobeIcon />}
              title={intl.formatMessage(messages.signInTitle)}
              description={intl.formatMessage(messages.signInBody)}
              action={
                <>
                  <Button
                    variant="primary"
                    loading={action === "login"}
                    disabled={busy}
                    onClick={() =>
                      void run("login", async () => {
                        loginAbort.current = new AbortController();
                        const next = await api.login(loginAbort.current.signal);
                        setAuth(next);
                        await settle();
                      })
                    }
                  >
                    <ArrowSquareOutIcon size={18} aria-hidden="true" />{" "}
                    {intl.formatMessage(messages.signInWith)}
                  </Button>
                  {action === "login" && (
                    <Button onClick={() => loginAbort.current?.abort()}>
                      {intl.formatMessage(messages.cancel)}
                    </Button>
                  )}
                </>
              }
            />
          )
        ) : (
          <>
            {deletionNotice && (
              <p role="status" className={`${card} text-body-sm`}>
                {deletionNotice}
              </p>
            )}
            {pendingDeletion && (
              <div className={card}>
                <p className="m-0 text-label">
                  {intl.formatMessage(messages.unknownStatus)}
                </p>
                <p className="text-body-sm text-muted">
                  {" "}
                  {intl.formatMessage(messages.unknownBody)}
                </p>
                <p className="break-all font-mono text-body-sm">
                  {pendingDeletion.request.host}
                </p>
                <p className="text-body-sm text-muted">
                  {" "}
                  {intl.formatMessage(messages.unknownContact)}
                </p>
                <p className="select-all break-all font-mono text-body-sm">
                  {pendingDeletion.request.request_id}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    loading={action === "delete"}
                    disabled={busy || !deletionEnabled || !ready}
                    onClick={() => void checkPendingDeletion(pendingDeletion)}
                  >
                    {" "}
                    {intl.formatMessage(messages.checkStatus)}
                  </Button>
                </div>
                {!deletionEnabled && (
                  <p className="text-body-sm text-muted">
                    {" "}
                    {intl.formatMessage(messages.deletionOff)}
                  </p>
                )}
              </div>
            )}
            {deletionEnabled && blockedOwner && (
              <p role="status" className={`${card} text-body-sm`}>
                {blockedOwner === bound
                  ? intl.formatMessage(messages.blockedHere)
                  : intl.formatMessage(messages.blockedOther, {
                      npub: npub(blockedOwner),
                    })}
              </p>
            )}
            {communities.length > 0 && (
              <div className="flex flex-col gap-3">
                <Tabs<"active" | "archived">
                  variant="capsule"
                  label={intl.formatMessage(messages.statusLabel)}
                  trailingAction={
                    <div className="flex w-full min-w-0 items-center gap-2 self-end sm:w-auto">
                      {refreshAction}
                      {connectedMark}
                      <div className="min-w-0 flex-1 sm:w-60">
                        <SearchField
                          variant="capsule"
                          label={intl.formatMessage(messages.searchLabel)}
                          placeholder={intl.formatMessage(messages.search)}
                          value={listQuery}
                          onValueChange={(value) => {
                            if (active()) setListQuery(value);
                          }}
                        />
                      </div>
                    </div>
                  }
                  items={[
                    {
                      value: "active",
                      label: intl.formatMessage(messages.active),
                    },
                    {
                      value: "archived",
                      label: intl.formatMessage(messages.archived),
                    },
                  ]}
                  value={listTab}
                  onValueChange={(value) => {
                    if (active()) setListTab(value);
                  }}
                  renderPanel={(panel) => {
                    const rows = communities.filter(
                      (community) =>
                        Boolean(community.archived_at) ===
                          (panel === "archived") &&
                        (!needle ||
                          [
                            community.name,
                            community.slug,
                            community.normalized_host,
                          ].some((value) =>
                            value?.toLowerCase().includes(needle),
                          )),
                    );
                    return (
                      <>
                        {rows.length === 0 && (
                          <p className="py-12 text-center text-body-sm text-secondary">
                            {needle
                              ? intl.formatMessage(messages.noMatch)
                              : panel === "archived"
                                ? intl.formatMessage(messages.noArchived)
                                : intl.formatMessage(messages.noActive)}
                          </p>
                        )}
                        <ul
                          className="m-0 list-none p-0"
                          aria-label={intl.formatMessage(
                            panel === "active"
                              ? messages.activeCommunities
                              : messages.archivedCommunities,
                          )}
                        >
                          {rows.map((community, index) => {
                            const name =
                              community.name ??
                              community.slug ??
                              intl.formatMessage(messages.hosted);
                            const url = relayUrl(community);
                            const archived = Boolean(community.archived_at);
                            const deletionPending =
                              pendingDeletion?.request.community_id ===
                              community.id;
                            return (
                              <li
                                key={
                                  community.id ??
                                  community.normalized_host ??
                                  index
                                }
                              >
                                <ManagementRow
                                  icon={<GlobeIcon size={20} />}
                                  title={name}
                                  detail={url ?? undefined}
                                  status={
                                    archived
                                      ? intl.formatMessage(
                                          messages.archivedStatus,
                                        )
                                      : undefined
                                  }
                                  actions={
                                    <>
                                      <MenuRoot>
                                        <MenuTrigger
                                          render={
                                            <IconButton
                                              ref={(button) => {
                                                if (!url) return;
                                                if (button)
                                                  rowActions.current.set(
                                                    url,
                                                    button,
                                                  );
                                                else
                                                  rowActions.current.delete(
                                                    url,
                                                  );
                                              }}
                                              variant="bare"
                                              size="sm"
                                              shape="row-end"
                                              aria-label={intl.formatMessage(
                                                messages.moreActions,
                                                { name },
                                              )}
                                              icon={<DotsThreeIcon size={18} />}
                                            />
                                          }
                                        />
                                        <MenuPopup
                                          align="end"
                                          aria-label={intl.formatMessage(
                                            messages.moreActions,
                                            { name },
                                          )}
                                        >
                                          {!archived && url && ready && (
                                            <MenuItem
                                              disabled={busy}
                                              onClick={() => void copy(url)}
                                            >
                                              {" "}
                                              {intl.formatMessage(
                                                messages.copyAddress,
                                              )}
                                            </MenuItem>
                                          )}
                                          {archived ? (
                                            <>
                                              <MenuItem
                                                disabled={
                                                  busy ||
                                                  !community.id ||
                                                  deletionPending
                                                }
                                                onClick={() =>
                                                  setConfirm({
                                                    title: intl.formatMessage(
                                                      messages.unarchiveTitle,
                                                      {
                                                        name,
                                                      },
                                                    ),
                                                    description:
                                                      intl.formatMessage(
                                                        messages.unarchiveBody,
                                                      ),
                                                    action: intl.formatMessage(
                                                      messages.unarchive,
                                                    ),
                                                    run: () =>
                                                      mutate(
                                                        "unarchive",
                                                        community,
                                                        intl.formatMessage(
                                                          messages.unarchiveFailed,
                                                        ),
                                                      ),
                                                  })
                                                }
                                              >
                                                <MenuIcon>
                                                  <BoxArrowUpIcon
                                                    size={16}
                                                    aria-hidden="true"
                                                  />
                                                </MenuIcon>{" "}
                                                {intl.formatMessage(
                                                  messages.unarchive,
                                                )}
                                              </MenuItem>
                                              {deletionEnabled &&
                                                ready &&
                                                community.id &&
                                                community.normalized_host && (
                                                  <MenuItem
                                                    tone="danger"
                                                    disabled={
                                                      busy ||
                                                      Boolean(
                                                        pendingDeletion,
                                                      ) ||
                                                      Boolean(blockedOwner)
                                                    }
                                                    onClick={() =>
                                                      setDeleteTarget(community)
                                                    }
                                                  >
                                                    <MenuIcon>
                                                      <TrashIcon
                                                        size={16}
                                                        aria-hidden="true"
                                                      />
                                                    </MenuIcon>{" "}
                                                    {intl.formatMessage(
                                                      messages.delete,
                                                    )}
                                                  </MenuItem>
                                                )}
                                            </>
                                          ) : (
                                            <>
                                              <MenuItem
                                                disabled={busy || !community.id}
                                                onClick={() =>
                                                  setTransfer(community)
                                                }
                                              >
                                                <MenuIcon>
                                                  <ArrowsLeftRightIcon
                                                    size={16}
                                                    aria-hidden="true"
                                                  />
                                                </MenuIcon>{" "}
                                                {intl.formatMessage(
                                                  messages.transferOwnership,
                                                )}
                                              </MenuItem>
                                              <MenuItem
                                                disabled={busy || !community.id}
                                                onClick={() =>
                                                  setConfirm({
                                                    title: intl.formatMessage(
                                                      messages.archiveTitle,
                                                      { name },
                                                    ),
                                                    description:
                                                      intl.formatMessage(
                                                        messages.archiveBody,
                                                      ),
                                                    action: intl.formatMessage(
                                                      messages.archive,
                                                    ),
                                                    caution: "guarded",
                                                    run: () =>
                                                      mutate(
                                                        "archive",
                                                        community,
                                                        intl.formatMessage(
                                                          messages.archiveFailed,
                                                        ),
                                                      ),
                                                  })
                                                }
                                              >
                                                <MenuIcon>
                                                  <ArchiveIcon
                                                    size={16}
                                                    aria-hidden="true"
                                                  />
                                                </MenuIcon>{" "}
                                                {intl.formatMessage(
                                                  messages.archive,
                                                )}
                                              </MenuItem>
                                            </>
                                          )}
                                        </MenuPopup>
                                      </MenuRoot>
                                    </>
                                  }
                                />
                              </li>
                            );
                          })}
                        </ul>
                      </>
                    );
                  }}
                />
              </div>
            )}
            <PopoverRoot
              open={Boolean(shown)}
              onOpenChange={(open) => !open && setHandoff(null)}
            >
              <PopoverPopup
                side="top"
                align="end"
                size="compact"
                anchor={() =>
                  (shown && rowActions.current.get(shown.url)) ||
                  createTrigger.current
                }
                initialFocus={false}
                finalFocus={false}
                aria-label={intl.formatMessage(messages.addressLabel)}
              >
                {shown?.copied && (
                  <p role="status" className="m-0 text-body-sm text-muted">
                    {" "}
                    {intl.formatMessage(messages.addressCopied)}
                  </p>
                )}
                {shown && !shown.copied && (
                  <div role="alert" className="text-body-sm">
                    <p className="m-0">
                      {" "}
                      {intl.formatMessage(messages.copyFailed)}
                    </p>
                    <p className="m-0 select-all break-all font-mono">
                      {shown.url}
                    </p>
                    <div className="mt-2">
                      <Button
                        disabled={busy || !ready}
                        onClick={() => void copy(shown.url)}
                      >
                        {" "}
                        {intl.formatMessage(messages.copyAgain)}
                      </Button>
                    </div>
                  </div>
                )}
              </PopoverPopup>
            </PopoverRoot>
            <CreateCommunity
              open={createOpen}
              close={() => {
                setCreateOpen(false);
                onCreateClose?.();
              }}
              quotaLabel={
                quotaState && !organizationModel
                  ? intl.formatMessage(messages.quotaUsed, {
                      used: quotaState.used,
                      limit: quotaState.limit,
                    })
                  : null
              }
              failure={failure}
              api={api}
              organizations={organizationModel ? creatable : undefined}
              enabled={ready && createRefusal === null}
              atLimit={createRefusal}
              busy={busy}
              creating={action === "create"}
              onCreate={(name, organization) =>
                run("create", async () => {
                  // `run` has just started this operation's generation.
                  const at = generation.current;
                  const intent = organization && `${organization}/${name}`;
                  let key = intent && createKeys.current.get(intent);
                  if (intent && !key) {
                    key = crypto.randomUUID();
                    createKeys.current.set(intent, key);
                  }
                  const reply = check(
                    organization && key
                      ? await api.call("organization-create", {
                          organization_id: organization,
                          slug: name,
                          name,
                          idempotency_key: key,
                        })
                      : await api.call("create", { name }),
                    intl.formatMessage(messages.createFailed),
                    organizationModel ? undefined : quotaState?.limit,
                  );
                  if (intent) createKeys.current.delete(intent);
                  // Join or hand off the address before refreshing, so a failed
                  // refresh cannot lose it. The join dialog connects at once, as
                  // first run's Create community does. Like the clipboard, a
                  // retired or replaced card (another account) opens nothing.
                  const url = reply.community && relayUrl(reply.community);
                  if (
                    url &&
                    !(
                      join &&
                      activeRef.current() &&
                      at === generation.current &&
                      join(url)
                    )
                  )
                    await copy(url);
                  await settle();
                })
              }
            />
          </>
        )}
      </ManagementSection>
      {deleteTarget && bound && (
        <DeleteCommunityDialog
          community={deleteTarget}
          pending={action === "delete"}
          failure={failure}
          close={() => setDeleteTarget(null)}
          onDelete={() => {
            const occupied = readPendingDeletion();
            if (blockedOwner && !occupied) {
              setBlockedOwner(null);
              setError(intl.formatMessage(messages.tryAgainPeriod));
              return;
            }
            if (blockedOwner || occupied) {
              if (
                occupied?.owner_pubkey === bound &&
                occupied.backend_origin === api.origin()
              ) {
                setPendingDeletion(occupied);
                setError(intl.formatMessage(messages.notSentPending));
              } else if (occupied) {
                setBlockedOwner(occupied.owner_pubkey);
                setError(
                  occupied.owner_pubkey === bound
                    ? intl.formatMessage(messages.notSentOtherApp)
                    : intl.formatMessage(messages.notSentOtherIdentity, {
                        npub: npub(occupied.owner_pubkey),
                      }),
                );
              }
              return;
            }
            let pending: PendingDeletion;
            try {
              pending = makePendingDeletion(bound, deleteTarget, api.origin());
              persistPendingDeletion(pending);
            } catch {
              const stored = readPendingDeletion();
              if (
                stored?.owner_pubkey === bound &&
                stored.backend_origin === api.origin()
              )
                setPendingDeletion(stored);
              setError(intl.formatMessage(messages.notSentRecord));
              return;
            }
            setPendingDeletion(pending);
            setDeleteTarget(null);
            void run("delete", async () => {
              const at = generation.current;
              await settleDeletion(pending, at, () =>
                api.admitDeletion(pending.request, "fresh"),
              );
            });
          }}
        />
      )}
      {confirm && (
        <AlertDialog
          title={confirm.title}
          description={confirm.description}
          pending={busy}
          initialFocus={confirm.caution ? cancel : proceed}
          onClose={() => setConfirm(null)}
          {...(failure ? { children: failure } : {})}
          actions={
            <>
              <Button
                ref={cancel}
                disabled={busy}
                onClick={() => setConfirm(null)}
              >
                {intl.formatMessage(messages.cancel)}
              </Button>
              <Button
                ref={proceed}
                variant={
                  confirm.caution === "permanent" ? "destructive" : "prominent"
                }
                loading={busy}
                onClick={() =>
                  void run("confirm", confirm.run).then(
                    (ok) => ok && setConfirm(null),
                  )
                }
              >
                {confirm.action}
              </Button>
            </>
          }
        />
      )}
      {transfer && (
        <TransferDialog
          name={
            transfer.name ??
            transfer.slug ??
            intl.formatMessage(messages.thisCommunity)
          }
          busy={busy}
          failure={failure}
          close={() => setTransfer(null)}
          onTransfer={(recipient) =>
            run("transfer", async () => {
              const reply = await api.call("transfer", {
                communityId: transfer.id ?? "",
                transfereeNpub: recipient,
              });
              if (reply.error?.code === "limit_reached")
                throw new ApiFailure(
                  "limit_reached",
                  intl.formatMessage(messages.recipientLimit),
                  reply.correlation_id,
                );
              check(reply, intl.formatMessage(messages.transferFailed));
              // The community is no longer owned; drop it before refreshing.
              setCommunities((list) =>
                list.filter((item) => item.id !== transfer.id),
              );
              await settle();
            }).then((ok) => ok && setTransfer(null))
          }
        />
      )}
    </section>
  );
}

function DeleteCommunityDialog({
  community,
  pending,
  failure,
  close,
  onDelete,
}: {
  community: Community;
  pending: boolean;
  failure: ReactNode;
  close(): void;
  onDelete(): void;
}) {
  const intl = activeIntl();
  const hostInput = useRef<HTMLInputElement>(null);
  const [host, setHost] = useState("");
  const [acknowledged, setAcknowledged] = useState(false);
  const expected = community.normalized_host ?? "";
  const name =
    community.name ??
    community.slug ??
    intl.formatMessage(messages.thisCommunity);
  const confirmed = host === expected && acknowledged;
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && close()}
      size="compact"
      initialFocus={hostInput}
      title={intl.formatMessage(messages.deleteTitle, { name })}
      description={intl.formatMessage(messages.deleteDescription)}
      preventClose={pending}
      actions={
        <>
          {" "}
          <Button disabled={pending} onClick={close}>
            {intl.formatMessage(messages.cancel)}
          </Button>
          <Button
            variant="prominent"
            loading={pending}
            disabled={!confirmed || pending}
            onClick={onDelete}
          >
            {" "}
            {intl.formatMessage(messages.startDeletion)}
          </Button>
        </>
      }
    >
      <div className="space-y-4 text-body-sm">
        <p className="m-0"> {intl.formatMessage(messages.deleteWarning)}</p>
        <Field label={intl.formatMessage(messages.typeHost)}>
          <Input
            ref={hostInput}
            autoComplete="off"
            spellCheck={false}
            value={host}
            onValueChange={setHost}
          />
        </Field>
        <p className="m-0 break-all font-mono">{expected}</p>
        <Checkbox
          checked={acknowledged}
          onCheckedChange={(checked) => setAcknowledged(checked === true)}
          label={intl.formatMessage(messages.acknowledge)}
        />
        {failure}
      </div>
    </Dialog>
  );
}

function CreateCommunity({
  open,
  close,
  quotaLabel,
  failure,
  api,
  organizations,
  enabled,
  atLimit,
  busy,
  creating,
  onCreate,
}: {
  open: boolean;
  close(): void;
  quotaLabel: string | null;
  failure: ReactNode;
  api: Api;
  /** The organizations the account may create a community in; undefined
   * without the organization model (the community is named by host). */
  organizations: readonly AccountOrganization[] | undefined;
  enabled: boolean;
  atLimit: string | null;
  busy: boolean;
  creating: boolean;
  onCreate(name: string, organization?: string): Promise<boolean>;
}) {
  const intl = activeIntl();
  const formId = useId();
  const addressInput = useRef<HTMLInputElement>(null);
  const deferredFocus = useRef<Element | null>(null);
  useEffect(() => {
    if (!open) deferredFocus.current = null;
    else if (enabled && !busy) {
      // Only finish the opening focus attempt if the user has not moved it.
      if (
        deferredFocus.current &&
        deferredFocus.current === document.activeElement
      )
        addressInput.current?.focus();
      deferredFocus.current = null;
    }
  }, [open, enabled, busy]);
  const [chosen, setChosen] = useState<string>();
  const organization = (
    organizations?.find((candidate) => candidate.id === chosen) ??
    organizations?.[0]
  )?.id;
  // The host Builderlab named for an organization's slug, for the status line.
  const [named, setNamed] = useState<{ key: string; host: string }>();
  const availability = useCallback(
    async (name: string) => {
      if (!organization)
        return Boolean(
          check(
            await api.call("availability", { name }),
            activeIntl().formatMessage(messages.availabilityFailed),
          ).available,
        );
      const reply = check(
        await api.call("organization-availability", {
          organization_id: organization,
          slug: name,
        }),
        activeIntl().formatMessage(messages.availabilityFailed),
      );
      if (typeof reply.host === "string")
        setNamed({ key: `${organization}/${name}`, host: reply.host });
      return Boolean(reply.available);
    },
    [api, organization],
  );
  const address = useCommunityAddress(
    availability,
    enabled,
    organization ? MAX_ORGANIZATION_SLUG : undefined,
  );
  const host =
    organization && named?.key === `${organization}/${address.name}`
      ? named.host
      : undefined;
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !creating) {
          address.setName("");
          close();
        }
      }}
      size="default"
      footerGap="compact"
      initialFocus={() => {
        const input = addressInput.current;
        deferredFocus.current = input?.disabled ? document.activeElement : null;
        return input ?? false;
      }}
      preventClose={creating}
      title={intl.formatMessage(messages.createCommunity)}
      description={
        organizations && organizations.length > 1
          ? intl.formatMessage(messages.chooseOrgAddress)
          : intl.formatMessage(messages.chooseAddress)
      }
      leadingActions={
        quotaLabel && (
          <p className="m-0 text-body-sm text-muted">{quotaLabel}</p>
        )
      }
      actions={
        <>
          <Button
            variant="subtle"
            disabled={creating}
            onClick={() => {
              address.setName("");
              close();
            }}
          >
            {intl.formatMessage(messages.cancel)}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            aria-label={intl.formatMessage(messages.createCommunity)}
            loading={creating}
            disabled={!address.ready || busy}
          >
            {intl.formatMessage(messages.create)}
          </Button>
        </>
      }
    >
      {failure}
      <form
        id={formId}
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (address.ready)
            void onCreate(address.name, organization).then((ok) => {
              if (ok) {
                address.setName("");
                close();
              }
            });
        }}
      >
        {atLimit && <p className="m-0 text-body-sm text-muted">{atLimit}</p>}
        {organizations && organizations.length > 1 && organization && (
          <Select
            label={intl.formatMessage(messages.organization)}
            value={organization}
            disabled={busy}
            onValueChange={setChosen}
            groups={[
              {
                label: "",
                options: organizations.map((candidate) => ({
                  value: candidate.id,
                  label: candidate.name,
                })),
              },
            ]}
          />
        )}
        <CommunityAddressField
          address={address}
          busy={busy}
          inputRef={addressInput}
          {...(organization
            ? {
                suffix: null,
                available: host
                  ? intl.formatMessage(messages.hostAvailable, { host })
                  : undefined,
              }
            : {})}
        />
      </form>
    </Dialog>
  );
}

function TransferDialog({
  name,
  busy,
  failure,
  close,
  onTransfer,
}: {
  name: string;
  busy: boolean;
  failure: ReactNode;
  close(): void;
  onTransfer(npub: string): void;
}) {
  const intl = activeIntl();
  const recipientInput = useRef<HTMLInputElement>(null);
  const [recipient, setRecipient] = useState("");
  const valid = /^npub1[02-9ac-hj-np-z]{58}$/.test(recipient);
  return (
    <Dialog
      open
      onOpenChange={(open) => !open && close()}
      preventClose={busy}
      initialFocus={recipientInput}
      title={intl.formatMessage(messages.transferOwnership)}
      description={intl.formatMessage(messages.transferDescription, { name })}
      actions={
        <>
          {" "}
          <Button disabled={busy} onClick={close}>
            {intl.formatMessage(messages.cancel)}
          </Button>
          <Button
            variant="destructive"
            loading={busy}
            disabled={!valid}
            onClick={() => onTransfer(recipient)}
          >
            {" "}
            {intl.formatMessage(messages.transferOwnership)}
          </Button>
        </>
      }
    >
      <Field
        label={intl.formatMessage(messages.recipient)}
        invalid={Boolean(recipient) && !valid}
        error={
          recipient && !valid
            ? intl.formatMessage(messages.invalidNpub)
            : undefined
        }
      >
        <Input
          ref={recipientInput}
          autoComplete="off"
          spellCheck={false}
          placeholder="npub1…"
          value={recipient}
          onValueChange={(value) => setRecipient(value.trim())}
        />
      </Field>
      {failure}
    </Dialog>
  );
}
