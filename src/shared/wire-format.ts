// Wire format, kept for compatibility with stored events.
//
// Values that relays, stored events, saved files and other clients already
// hold. They keep the names they had before the Colmenis rename; do not add
// new `buzz` names.

/** A repository's channel. */
export const CHANNEL_TAG = "buzz-channel";

/** A repository's branch protection rule. */
export const PROTECT_TAG = "buzz-protect";

/** A repository's listing visibility. */
export const VISIBILITY_TAG = "buzz-visibility";

/** Another channel a repository belongs to. */
export const RELATED_CHANNEL_TAG = "buzz-related-channel";

/** The NIP-11 extension for solo member role updates. */
export const SOLO_MEMBER_ROLE_EXTENSION = "buzz-solo-member-role";

/** The message an agent's reply answers. */
export const REQUEST_TAG = "buzz:request";

/** The thread a channel copy was sent from. */
export const SENT_FROM_THREAD_TAG = "buzz:sent-from-thread";

/** The message a sent-to-channel copy copies. */
export const COPY_OF_TAG = "buzz:copy-of";

/** A relay notice. */
export const NOTICE_TAG = "buzz:notice";

/** A workflow's message. */
export const WORKFLOW_TAG = "buzz:workflow";

/** A workflow message's owner. */
export const WORKFLOW_OWNER_TAG = "buzz:workflow-owner";

/** Whom a workflow message mentions. */
export const WORKFLOW_MENTION_TAG = "buzz:workflow-mention";

/** NIP-AP synced agent settings. */
export const AGENT_SETTINGS_TYPE = "buzz.agent.settings";

/** NIP-AP synced agent instructions. */
export const AGENT_INSTRUCTIONS_TYPE = "buzz.agent.instructions";

/** Saved view state's storage key prefix. */
export const VIEW_STATE_PREFIX = "buzz-view.v1:";

/** A Bestie feature block's marker. */
export const BESTIE_FEATURE_MARKER = "buzz:bestie/";

/** An exported agent's format. */
export const AGENT_SNAPSHOT_FORMAT = "buzz-agent-snapshot";

/** The PNG text chunk of an exported agent written before the Colmenis
 * rename; still read. */
// TODO(rename-cleanup): drop once no snapshot carries this chunk.
export const LEGACY_AGENT_SNAPSHOT_CHUNK = "buzz_agent_snapshot";

/** The PNG text chunk of an exported team written before the Colmenis rename;
 * still read. */
export const LEGACY_TEAM_SNAPSHOT_CHUNK = "buzz_team_snapshot";
