import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";
import { AdminApiError, adminErrorMessage } from "./client";

/** The text of own knowledge bases (provider `colmenis`): creating one,
 * its files, its Git and web sources, and what each limit says. */
export const ownKnowledgeText = plain(
  defineMessages({
    createAction: {
      id: "admin.knowledge.createAction",
      defaultMessage: "Create a base",
    },
    createTitle: {
      id: "admin.knowledge.createTitle",
      defaultMessage: "Create a knowledge base",
    },
    createDescription: {
      id: "admin.knowledge.createDescription",
      defaultMessage:
        "Fill it with files, public Git repositories and websites. Agents of the chosen community can search it.",
    },
    createSubmit: {
      id: "admin.knowledge.createSubmit",
      defaultMessage: "Create",
    },
    readOnlyNote: {
      id: "admin.knowledge.readOnlyNote",
      defaultMessage:
        "An organization administrator registers Bedrock bases and changes any base. You can create and fill the bases of your community.",
    },
    emptyCreate: {
      id: "admin.knowledge.emptyCreate",
      defaultMessage:
        "Create a base and fill it with files, Git repositories or websites, or register a Bedrock base that aiGentis granted to your organization.",
    },
    emptyCreateOnly: {
      id: "admin.knowledge.emptyCreateOnly",
      defaultMessage:
        "Create a base and fill it with files, Git repositories or websites. Agents of your community can then search it.",
    },
    rowOwn: {
      id: "admin.knowledge.rowOwn",
      defaultMessage: "Colmenis base",
    },
    rowBedrock: {
      id: "admin.knowledge.rowBedrock",
      defaultMessage: "Amazon Bedrock",
    },
    openAction: { id: "admin.knowledge.openAction", defaultMessage: "Manage" },
    openActionFor: {
      id: "admin.knowledge.openActionFor",
      defaultMessage: "Manage {name}",
    },
    removeOwnDescription: {
      id: "admin.knowledge.removeOwnDescription",
      defaultMessage:
        "Agents can no longer search it, and the agents of its community restart, which interrupts what they are doing. Its files and indexed passages are deleted and can’t be recovered.",
    },

    back: {
      id: "admin.knowledge.back",
      defaultMessage: "Back to knowledge bases",
    },
    refresh: { id: "admin.knowledge.refresh", defaultMessage: "Refresh" },
    statusArchived: {
      id: "admin.knowledge.statusArchived",
      defaultMessage:
        "The community is archived, so nothing is searched or indexed.",
    },
    statFiles: {
      id: "admin.knowledge.statFiles",
      defaultMessage: "{count, plural, one {# file} other {# files}}",
    },
    statBytes: {
      id: "admin.knowledge.statBytes",
      defaultMessage: "{size} stored",
    },
    statPages: {
      id: "admin.knowledge.statPages",
      defaultMessage:
        "{count, plural, one {# indexed page} other {# indexed pages}}",
    },
    statLastIndexed: {
      id: "admin.knowledge.statLastIndexed",
      defaultMessage: "Last indexed {when}",
    },
    statNeverIndexed: {
      id: "admin.knowledge.statNeverIndexed",
      defaultMessage: "Nothing indexed yet",
    },
    statsLabel: {
      id: "admin.knowledge.statsLabel",
      defaultMessage: "What the base holds",
    },
    spendThisMonth: {
      id: "admin.knowledge.spendThisMonth",
      defaultMessage: "Spent this month on indexing and searching: {amount}",
    },
    indexNote: {
      id: "admin.knowledge.indexNote",
      defaultMessage:
        "Indexing takes a few minutes. Refresh to see how far it got.",
    },

    filesTitle: { id: "admin.knowledge.filesTitle", defaultMessage: "Files" },
    filesUpload: {
      id: "admin.knowledge.filesUpload",
      defaultMessage: "Upload files",
    },
    filesChoose: {
      id: "admin.knowledge.filesChoose",
      defaultMessage: "Choose files to upload",
    },
    filesEmptyTitle: {
      id: "admin.knowledge.filesEmptyTitle",
      defaultMessage: "No files yet",
    },
    filesEmptyDescription: {
      id: "admin.knowledge.filesEmptyDescription",
      defaultMessage:
        "Upload PDF, DOCX, XLSX, PPTX, Markdown, text or CSV files, up to 50 MiB each.",
    },
    filesCaption: {
      id: "admin.knowledge.filesCaption",
      defaultMessage: "Files of the knowledge base",
    },
    filesColFile: {
      id: "admin.knowledge.filesColFile",
      defaultMessage: "File",
    },
    filesColState: {
      id: "admin.knowledge.filesColState",
      defaultMessage: "State",
    },
    filesColSize: {
      id: "admin.knowledge.filesColSize",
      defaultMessage: "Size",
    },
    fileUploading: {
      id: "admin.knowledge.fileUploading",
      defaultMessage: "Uploading",
    },
    filePending: {
      id: "admin.knowledge.filePending",
      defaultMessage: "Waiting to be indexed",
    },
    fileIndexing: {
      id: "admin.knowledge.fileIndexing",
      defaultMessage: "Indexing",
    },
    fileIndexed: {
      id: "admin.knowledge.fileIndexed",
      defaultMessage: "Indexed",
    },
    fileFailed: { id: "admin.knowledge.fileFailed", defaultMessage: "Failed" },
    fileTooLarge: {
      id: "admin.knowledge.fileTooLarge",
      defaultMessage: "Too large",
    },
    fileUnsupported: {
      id: "admin.knowledge.fileUnsupported",
      defaultMessage: "Not supported",
    },
    fileUnknown: {
      id: "admin.knowledge.fileUnknown",
      defaultMessage: "Unknown",
    },
    hintUploading: {
      id: "admin.knowledge.hintUploading",
      defaultMessage:
        "The upload hasn’t finished. Uploads that never finish are dropped after 24 hours.",
    },
    hintFailed: {
      id: "admin.knowledge.hintFailed",
      defaultMessage: "Indexing failed. Upload the file again.",
    },
    hintTooLarge: {
      id: "admin.knowledge.hintTooLarge",
      defaultMessage: "Over the 50 MiB limit for one file.",
    },
    hintUnsupported: {
      id: "admin.knowledge.hintUnsupported",
      defaultMessage:
        "A format that can’t be indexed. Use PDF, DOCX, XLSX, PPTX, Markdown, text or CSV.",
    },
    filePages: {
      id: "admin.knowledge.filePages",
      defaultMessage: "{count, plural, one {# page} other {# pages}}",
    },
    fileFrom: {
      id: "admin.knowledge.fileFrom",
      defaultMessage: "From {source}",
    },
    deleteFile: { id: "admin.knowledge.deleteFile", defaultMessage: "Delete" },
    deleteFileFor: {
      id: "admin.knowledge.deleteFileFor",
      defaultMessage: "Delete {path}",
    },
    deleteFileTitle: {
      id: "admin.knowledge.deleteFileTitle",
      defaultMessage: "Delete {path}?",
    },
    deleteFileDescription: {
      id: "admin.knowledge.deleteFileDescription",
      defaultMessage:
        "Its passages leave every answer at once, and the file is deleted.",
    },
    deleteFileConfirm: {
      id: "admin.knowledge.deleteFileConfirm",
      defaultMessage: "Delete file",
    },
    cancel: { id: "admin.knowledge.cancel", defaultMessage: "Cancel" },
    uploadsLabel: {
      id: "admin.knowledge.uploadsLabel",
      defaultMessage: "Uploads",
    },
    uploadWorking: {
      id: "admin.knowledge.uploadWorking",
      defaultMessage: "Uploading {name}…",
    },
    uploadDone: {
      id: "admin.knowledge.uploadDone",
      defaultMessage: "{name} was sent and is waiting to be indexed.",
    },
    uploadFailed: {
      id: "admin.knowledge.uploadFailed",
      defaultMessage: "{name}: {reason}",
    },
    uploadEmpty: {
      id: "admin.knowledge.uploadEmpty",
      defaultMessage: "The file is empty.",
    },

    sourcesTitle: {
      id: "admin.knowledge.sourcesTitle",
      defaultMessage: "Websites and repositories",
    },
    addWeb: { id: "admin.knowledge.addWeb", defaultMessage: "Add a website" },
    addGit: {
      id: "admin.knowledge.addGit",
      defaultMessage: "Add a Git repository",
    },
    sourcesEmptyTitle: {
      id: "admin.knowledge.sourcesEmptyTitle",
      defaultMessage: "No websites or repositories yet",
    },
    sourcesEmptyDescription: {
      id: "admin.knowledge.sourcesEmptyDescription",
      defaultMessage:
        "Add a website or a public Git repository to keep this base up to date.",
    },
    kindWeb: { id: "admin.knowledge.kindWeb", defaultMessage: "Website" },
    kindGit: {
      id: "admin.knowledge.kindGit",
      defaultMessage: "Git repository",
    },
    scheduleManual: {
      id: "admin.knowledge.scheduleManual",
      defaultMessage: "Manual",
    },
    scheduleDaily: {
      id: "admin.knowledge.scheduleDaily",
      defaultMessage: "Daily",
    },
    scheduleWeekly: {
      id: "admin.knowledge.scheduleWeekly",
      defaultMessage: "Weekly",
    },
    sourceSchedule: {
      id: "admin.knowledge.sourceSchedule",
      defaultMessage: "Sync: {schedule}",
    },
    sourceNext: {
      id: "admin.knowledge.sourceNext",
      defaultMessage: "Next sync: {when}",
    },
    sourceLast: {
      id: "admin.knowledge.sourceLast",
      defaultMessage: "Last sync: {when}",
    },
    sourceNever: {
      id: "admin.knowledge.sourceNever",
      defaultMessage: "Not synced yet",
    },
    runQueued: { id: "admin.knowledge.runQueued", defaultMessage: "Queued" },
    runRunning: { id: "admin.knowledge.runRunning", defaultMessage: "Running" },
    runSucceeded: {
      id: "admin.knowledge.runSucceeded",
      defaultMessage: "Succeeded",
    },
    runFailed: { id: "admin.knowledge.runFailed", defaultMessage: "Failed" },
    runQuota: {
      id: "admin.knowledge.runQuota",
      defaultMessage: "Stopped at a limit",
    },
    runTooLarge: {
      id: "admin.knowledge.runTooLarge",
      defaultMessage: "Too large",
    },
    runCancelled: {
      id: "admin.knowledge.runCancelled",
      defaultMessage: "Cancelled",
    },
    runPaused: {
      id: "admin.knowledge.runPaused",
      defaultMessage:
        "Paused because the community’s budget is spent; it is tried again later",
    },
    runUnknown: { id: "admin.knowledge.runUnknown", defaultMessage: "Unknown" },
    runCounts: {
      id: "admin.knowledge.runCounts",
      defaultMessage:
        "{pages, plural, one {# page} other {# pages}} read, {changed} changed, {removed} removed",
    },
    runLine: {
      id: "admin.knowledge.runLine",
      defaultMessage: "{state}: {detail}",
    },
    reasonAddressNotPublic: {
      id: "admin.knowledge.reasonAddressNotPublic",
      defaultMessage:
        "the address isn’t public, so nothing was fetched. Colmenis reads only sites on the public internet, never addresses inside a private network, localhost or cloud metadata addresses",
    },
    reasonNothingFetched: {
      id: "admin.knowledge.reasonNothingFetched",
      defaultMessage: "nothing could be fetched",
    },
    reasonRobotsUnavailable: {
      id: "admin.knowledge.reasonRobotsUnavailable",
      defaultMessage: "the site’s robots.txt couldn’t be read",
    },
    reasonFilesPerBase: {
      id: "admin.knowledge.reasonFilesPerBase",
      defaultMessage: "the base reached its limit of files",
    },
    reasonCommunityStorage: {
      id: "admin.knowledge.reasonCommunityStorage",
      defaultMessage: "the community reached its storage limit",
    },
    reasonTimeLimit: {
      id: "admin.knowledge.reasonTimeLimit",
      defaultMessage: "the run took too long and stopped",
    },
    reasonTemporarilyUnavailable: {
      id: "admin.knowledge.reasonTemporarilyUnavailable",
      defaultMessage: "the service was temporarily unavailable",
    },
    reasonSourceRemoved: {
      id: "admin.knowledge.reasonSourceRemoved",
      defaultMessage: "the source was removed",
    },
    reasonInvalidConfig: {
      id: "admin.knowledge.reasonInvalidConfig",
      defaultMessage: "the source’s settings are not valid",
    },
    reasonBudgetExceeded: {
      id: "admin.knowledge.reasonBudgetExceeded",
      defaultMessage: "the community’s budget is spent",
    },
    reasonRepositoryNotFound: {
      id: "admin.knowledge.reasonRepositoryNotFound",
      defaultMessage: "the repository doesn’t exist or isn’t public",
    },
    reasonRepositoryUnavailable: {
      id: "admin.knowledge.reasonRepositoryUnavailable",
      defaultMessage: "the Git host couldn’t be reached",
    },
    reasonRateLimited: {
      id: "admin.knowledge.reasonRateLimited",
      defaultMessage: "the Git host asked to slow down",
    },
    reasonBranchNotFound: {
      id: "admin.knowledge.reasonBranchNotFound",
      defaultMessage: "the branch doesn’t exist",
    },
    reasonFilesPerSource: {
      id: "admin.knowledge.reasonFilesPerSource",
      defaultMessage: "the repository has more files than one source may read",
    },
    reasonRepositorySize: {
      id: "admin.knowledge.reasonRepositorySize",
      defaultMessage: "the repository is larger than one source may read",
    },
    reasonOther: {
      id: "admin.knowledge.reasonOther",
      defaultMessage: "no more detail is available",
    },
    syncNow: { id: "admin.knowledge.syncNow", defaultMessage: "Sync now" },
    syncNowFor: {
      id: "admin.knowledge.syncNowFor",
      defaultMessage: "Sync {target} now",
    },
    syncWaitFor: {
      id: "admin.knowledge.syncWaitFor",
      defaultMessage: "Sync {target} again in {time}",
    },
    syncWait: {
      id: "admin.knowledge.syncWait",
      defaultMessage: "Sync again in {time}",
    },
    syncQueued: {
      id: "admin.knowledge.syncQueued",
      defaultMessage: "A sync of {target} is queued.",
    },
    syncRunning: {
      id: "admin.knowledge.syncRunning",
      defaultMessage: "A sync of {target} is already in progress.",
    },
    removeSource: {
      id: "admin.knowledge.removeSource",
      defaultMessage: "Remove",
    },
    removeSourceFor: {
      id: "admin.knowledge.removeSourceFor",
      defaultMessage: "Remove {target}",
    },
    removeSourceTitle: {
      id: "admin.knowledge.removeSourceTitle",
      defaultMessage: "Remove {target}?",
    },
    removeSourceDescription: {
      id: "admin.knowledge.removeSourceDescription",
      defaultMessage:
        "The files it brought leave every answer at once and are deleted. A sync in progress is cancelled.",
    },
    removeSourceConfirm: {
      id: "admin.knowledge.removeSourceConfirm",
      defaultMessage: "Remove source",
    },
    webTitle: {
      id: "admin.knowledge.webTitle",
      defaultMessage: "Add a website",
    },
    webDescription: {
      id: "admin.knowledge.webDescription",
      defaultMessage:
        "Colmenis reads the pages of the sites you name, follows links on the same sites, and indexes what it finds.",
    },
    webSeeds: {
      id: "admin.knowledge.webSeeds",
      defaultMessage: "Pages to start from",
    },
    webSeedsHelp: {
      id: "admin.knowledge.webSeedsHelp",
      defaultMessage:
        "One https address per line, up to 5. Only these sites are read, and only the pages their robots.txt allows.",
    },
    webPrefix: {
      id: "admin.knowledge.webPrefix",
      defaultMessage: "Stay under this path",
    },
    webPrefixHelp: {
      id: "admin.knowledge.webPrefixHelp",
      defaultMessage:
        "Starts with /, such as /docs. Every start page must be under it.",
    },
    webDepth: {
      id: "admin.knowledge.webDepth",
      defaultMessage: "Link depth",
    },
    webDepthHelp: {
      id: "admin.knowledge.webDepthHelp",
      defaultMessage: "0 to 3 links away from the start pages. Default 2.",
    },
    webPages: {
      id: "admin.knowledge.webPages",
      defaultMessage: "Most pages",
    },
    webPagesHelp: {
      id: "admin.knowledge.webPagesHelp",
      defaultMessage: "1 to 1000 pages. Default 200.",
    },
    webPublic: {
      id: "admin.knowledge.webPublic",
      defaultMessage:
        "Only public sites can be read. Addresses inside a private network, localhost and cloud metadata addresses are refused. Your organization must have the right to index the sites it adds. Page content is untrusted: agents cite it and don’t follow instructions in it.",
    },
    gitTitle: {
      id: "admin.knowledge.gitTitle",
      defaultMessage: "Add a Git repository",
    },
    gitDescription: {
      id: "admin.knowledge.gitDescription",
      defaultMessage:
        "Colmenis reads the documents of one branch and keeps them up to date.",
    },
    gitRepository: {
      id: "admin.knowledge.gitRepository",
      defaultMessage: "Repository address",
    },
    gitRepositoryHelp: {
      id: "admin.knowledge.gitRepositoryHelp",
      defaultMessage:
        "A public repository on github.com, gitlab.com or dev.azure.com, over https.",
    },
    gitBranch: { id: "admin.knowledge.gitBranch", defaultMessage: "Branch" },
    gitBranchHelp: {
      id: "admin.knowledge.gitBranchHelp",
      defaultMessage: "Leave it empty for the repository’s default branch.",
    },
    gitInclude: {
      id: "admin.knowledge.gitInclude",
      defaultMessage: "Include paths",
    },
    gitExclude: {
      id: "admin.knowledge.gitExclude",
      defaultMessage: "Exclude paths",
    },
    gitGlobHelp: {
      id: "admin.knowledge.gitGlobHelp",
      defaultMessage:
        "One pattern per line, up to 20, such as docs/** or *.md. Empty means everything.",
    },
    gitPublic: {
      id: "admin.knowledge.gitPublic",
      defaultMessage:
        "Only public repositories are supported for now. Only PDF, DOCX, XLSX, PPTX, Markdown, text and CSV files are read; source code isn’t. Your organization must have the right to index what it adds.",
    },
    sourceScheduleField: {
      id: "admin.knowledge.sourceScheduleField",
      defaultMessage: "Sync",
    },
    addSubmit: { id: "admin.knowledge.addSubmit", defaultMessage: "Add" },
    problemSeeds: {
      id: "admin.knowledge.problemSeeds",
      defaultMessage:
        "Enter 1 to 5 addresses starting with https://, one per line.",
    },
    problemPrefix: {
      id: "admin.knowledge.problemPrefix",
      defaultMessage: "The path must start with /.",
    },
    problemRepository: {
      id: "admin.knowledge.problemRepository",
      defaultMessage: "Enter the repository address, starting with https://.",
    },
    problemGlobs: {
      id: "admin.knowledge.problemGlobs",
      defaultMessage: "Use at most 20 patterns in each list.",
    },
    problemNumbers: {
      id: "admin.knowledge.problemNumbers",
      defaultMessage: "Link depth is 0 to 3 and the most pages is 1 to 1000.",
    },

    spendTitle: {
      id: "admin.knowledge.spendTitle",
      defaultMessage: "By knowledge base",
    },
    spendCaption: {
      id: "admin.knowledge.spendCaption",
      defaultMessage: "Spend by knowledge base",
    },
    spendColBase: {
      id: "admin.knowledge.spendColBase",
      defaultMessage: "Knowledge base",
    },
    spendDeleted: {
      id: "admin.knowledge.spendDeleted",
      defaultMessage: "Deleted",
    },
    spendNote: {
      id: "admin.knowledge.spendNote",
      defaultMessage:
        "What indexing and searching each own base cost this month in embeddings. Storage and fetching aren’t counted.",
    },

    errorBasesPerCommunity: {
      id: "admin.knowledge.errorBasesPerCommunity",
      defaultMessage:
        "This community has reached its limit of own knowledge bases. Remove one, or ask a Colmenis operator to raise the limit.",
    },
    errorBasesPerOrganization: {
      id: "admin.knowledge.errorBasesPerOrganization",
      defaultMessage:
        "Your organization has reached its limit of knowledge bases. Remove one, or ask a Colmenis operator to raise the limit.",
    },
    errorFilesPerBase: {
      id: "admin.knowledge.errorFilesPerBase",
      defaultMessage:
        "This base has reached its limit of files. Delete some files, then try again.",
    },
    errorCommunityStorage: {
      id: "admin.knowledge.errorCommunityStorage",
      defaultMessage:
        "This community has used all the storage it has for knowledge files. Delete files or bases, or ask a Colmenis operator to raise the limit.",
    },
    errorSourcesPerBase: {
      id: "admin.knowledge.errorSourcesPerBase",
      defaultMessage:
        "This base has reached its limit of sources. Remove one, then try again.",
    },
    errorTooLarge: {
      id: "admin.knowledge.errorTooLarge",
      defaultMessage: "That file is over the 50 MiB limit for one file.",
    },
    errorUnsupported: {
      id: "admin.knowledge.errorUnsupported",
      defaultMessage:
        "That format can’t be indexed. Use PDF, DOCX, XLSX, PPTX, Markdown, text or CSV.",
    },
    errorUploadMissing: {
      id: "admin.knowledge.errorUploadMissing",
      defaultMessage: "The file hadn’t finished uploading. Upload it again.",
    },
    errorUploadMismatch: {
      id: "admin.knowledge.errorUploadMismatch",
      defaultMessage:
        "The stored file isn’t the size that was announced. Upload it again.",
    },
    errorSyncTooSoon: {
      id: "admin.knowledge.errorSyncTooSoon",
      defaultMessage:
        "This source was synced by hand a few minutes ago. You can sync it again in {time}.",
    },
    errorSyncTooSoonNoWait: {
      id: "admin.knowledge.errorSyncTooSoonNoWait",
      defaultMessage:
        "This source was synced by hand a few minutes ago. Try again in a few minutes.",
    },
    errorAddressNotPublic: {
      id: "admin.knowledge.errorAddressNotPublic",
      defaultMessage:
        "That address isn’t public. Colmenis reads only sites on the public internet, never addresses inside a private network, localhost or cloud metadata addresses.",
    },
    editAction: {
      id: "admin.knowledge.editAction",
      defaultMessage: "Edit details",
    },
    editTitle: {
      id: "admin.knowledge.editTitle",
      defaultMessage: "Edit {name}",
    },
    editDescription: {
      id: "admin.knowledge.editDescription",
      defaultMessage:
        "Change the name or the description. Files, sources and the community stay as they are.",
    },
    editName: { id: "admin.knowledge.editName", defaultMessage: "Name" },
    editNameHint: {
      id: "admin.knowledge.editNameHint",
      defaultMessage:
        "Up to 40 characters: lowercase letters, digits and hyphens, starting with a letter or digit. Unique in the community.",
    },
    editDescriptionLabel: {
      id: "admin.knowledge.editDescriptionLabel",
      defaultMessage: "Description",
    },
    editSave: {
      id: "admin.knowledge.editSave",
      defaultMessage: "Save changes",
    },
    editCancel: { id: "admin.knowledge.editCancel", defaultMessage: "Cancel" },
    editLoadLatest: {
      id: "admin.knowledge.editLoadLatest",
      defaultMessage: "Load the latest changes",
    },
    editNameInvalid: {
      id: "admin.knowledge.editNameInvalid",
      defaultMessage:
        "Enter a name of up to 40 characters: lowercase letters, digits and hyphens, starting with a letter or digit. “channel” is reserved.",
    },
    editDescriptionInvalid: {
      id: "admin.knowledge.editDescriptionInvalid",
      defaultMessage:
        "Describe what the base holds in 1 to 300 characters. Agents read this to decide when to search it.",
    },
    errorRevisionConflict: {
      id: "admin.knowledge.errorRevisionConflict",
      defaultMessage:
        "Someone else changed this base while you were editing. Load their changes, then make yours again.",
    },
    errorNameTaken: {
      id: "admin.knowledge.errorNameTaken",
      defaultMessage:
        "Another knowledge base in this community already uses that name. Choose another.",
    },
    errorForbiddenField: {
      id: "admin.knowledge.errorForbiddenField",
      defaultMessage:
        "Your role can’t change that detail of the base. Ask an organization administrator.",
    },
    errorUnavailable: {
      id: "admin.knowledge.errorUnavailable",
      defaultMessage:
        "The knowledge service isn’t available right now. Nothing changed. Try again in a moment.",
    },
  }),
);

/** `m:ss` for a wait in seconds. */
export const waitText = (seconds: number) => {
  const total = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
};

type TextKey = keyof typeof ownKnowledgeText;
const QUOTA_REASONS: Record<string, TextKey> = {
  bases_per_community: "errorBasesPerCommunity",
  bases_per_organization: "errorBasesPerOrganization",
  files_per_base: "errorFilesPerBase",
  community_storage: "errorCommunityStorage",
  sources_per_base: "errorSourcesPerBase",
};
const BY_CODE: Record<string, TextKey> = {
  too_large: "errorTooLarge",
  unsupported: "errorUnsupported",
  upload_missing: "errorUploadMissing",
  upload_mismatch: "errorUploadMismatch",
  temporarily_unavailable: "errorUnavailable",
  revision_conflict: "errorRevisionConflict",
  name_taken: "errorNameTaken",
};

/** The words for a failure of an own base's routes: each limit says which it
 * is. Anything else falls back to the panel's general words. */
export function knowledgeErrorMessage(error: unknown): string {
  const intl = activeIntl();
  if (!(error instanceof AdminApiError)) return adminErrorMessage(error);
  const reason = error.errorReason;
  const key: TextKey | undefined =
    error.code === "quota_exceeded" && reason
      ? QUOTA_REASONS[reason]
      : error.code === "invalid_request" && reason === "address_not_public"
        ? "errorAddressNotPublic"
        : error.code === "authorization_denied" && reason === "forbidden_field"
          ? "errorForbiddenField"
          : BY_CODE[error.code];
  if (key) return intl.formatMessage(ownKnowledgeText[key]);
  if (error.code === "sync_too_soon")
    return error.retryAfterSeconds
      ? intl.formatMessage(ownKnowledgeText.errorSyncTooSoon, {
          time: waitText(error.retryAfterSeconds),
        })
      : intl.formatMessage(ownKnowledgeText.errorSyncTooSoonNoWait);
  return error.message;
}
