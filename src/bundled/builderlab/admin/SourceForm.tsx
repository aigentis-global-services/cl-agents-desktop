import { useId, useState } from "react";
import { activeIntl } from "../../../i18n/intl";
import { Button } from "../../../shared/design-system/ui/Button";
import { Dialog } from "../../../shared/design-system/ui/Dialog";
import { Field } from "../../../shared/design-system/ui/Field";
import { Input } from "../../../shared/design-system/ui/Input";
import { Select } from "../../../shared/design-system/ui/Select";
import { Textarea } from "../../../shared/design-system/ui/Textarea";
import type { AdminClient, SourceInput, SourceSchedule } from "./client";
import { knowledgeErrorMessage, ownKnowledgeText } from "./own-knowledge-text";
import { ErrorLine } from "./parts";
import type { Knowledge } from "./schema";
import { useSubmit } from "./use-submit";

const lines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
/** An optional whole number, `undefined` when empty, `NaN` when not one. */
const whole = (value: string) =>
  value.trim() === ""
    ? undefined
    : /^\d+$/.test(value.trim())
      ? Number(value)
      : Number.NaN;

/** Adds a website (seeds, path prefix, depth, pages, schedule) or a public Git
 * repository (address, branch, include and exclude patterns, schedule). */
export function SourceForm({
  client,
  orgId,
  knowledge,
  kind,
  onClose,
  onAdded,
}: {
  client: AdminClient;
  orgId: string;
  knowledge: Knowledge;
  kind: "web" | "git";
  onClose(): void;
  onAdded(): void;
}) {
  const intl = activeIntl();
  const web = kind === "web";
  const [seeds, setSeeds] = useState("");
  const [prefix, setPrefix] = useState("");
  const [depth, setDepth] = useState("");
  const [pages, setPages] = useState("");
  const [repository, setRepository] = useState("");
  const [branch, setBranch] = useState("");
  const [include, setInclude] = useState("");
  const [exclude, setExclude] = useState("");
  const [schedule, setSchedule] = useState<SourceSchedule>(
    web ? "weekly" : "daily",
  );
  const { pending, error, run } = useSubmit();
  const formId = useId();

  const seedList = lines(seeds);
  const includeList = lines(include);
  const excludeList = lines(exclude);
  const maxDepth = whole(depth);
  const maxPages = whole(pages);
  const problem = web
    ? seedList.length < 1 ||
      seedList.length > 5 ||
      seedList.some((seed) => !seed.startsWith("https://"))
      ? intl.formatMessage(ownKnowledgeText.problemSeeds)
      : prefix.trim() && !prefix.trim().startsWith("/")
        ? intl.formatMessage(ownKnowledgeText.problemPrefix)
        : (maxDepth !== undefined && !(maxDepth <= 3)) ||
            (maxPages !== undefined && !(maxPages >= 1 && maxPages <= 1000))
          ? intl.formatMessage(ownKnowledgeText.problemNumbers)
          : undefined
    : !repository.trim().startsWith("https://")
      ? intl.formatMessage(ownKnowledgeText.problemRepository)
      : includeList.length > 20 || excludeList.length > 20
        ? intl.formatMessage(ownKnowledgeText.problemGlobs)
        : undefined;

  const submit = async () => {
    if (problem) return;
    const input: SourceInput = web
      ? {
          kind: "web",
          seeds: seedList,
          schedule,
          ...(prefix.trim() ? { pathPrefix: prefix.trim() } : {}),
          ...(maxDepth !== undefined ? { maxDepth } : {}),
          ...(maxPages !== undefined ? { maxPages } : {}),
        }
      : {
          kind: "git",
          repository: repository.trim(),
          schedule,
          ...(branch.trim() ? { branch: branch.trim() } : {}),
          ...(includeList.length ? { include: includeList } : {}),
          ...(excludeList.length ? { exclude: excludeList } : {}),
        };
    const added = await run(async (signal) => {
      await client.addKnowledgeSource(
        orgId,
        knowledge.knowledgeId,
        input,
        signal,
      );
    });
    if (added) onAdded();
  };

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && !pending && onClose()}
      size="wide"
      preventClose={pending}
      title={intl.formatMessage(
        web ? ownKnowledgeText.webTitle : ownKnowledgeText.gitTitle,
      )}
      description={intl.formatMessage(
        web ? ownKnowledgeText.webDescription : ownKnowledgeText.gitDescription,
      )}
      actions={
        <>
          <Button disabled={pending} onClick={onClose}>
            {intl.formatMessage(ownKnowledgeText.cancel)}
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="prominent"
            loading={pending}
            disabled={!!problem || pending}
          >
            {intl.formatMessage(ownKnowledgeText.addSubmit)}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        {web ? (
          <>
            <Field
              label={intl.formatMessage(ownKnowledgeText.webSeeds)}
              description={intl.formatMessage(ownKnowledgeText.webSeedsHelp)}
            >
              <Textarea
                rows={3}
                spellCheck={false}
                value={seeds}
                onChange={(event) => setSeeds(event.target.value)}
              />
            </Field>
            <Field
              label={intl.formatMessage(ownKnowledgeText.webPrefix)}
              description={intl.formatMessage(ownKnowledgeText.webPrefixHelp)}
              optional
            >
              <Input
                autoComplete="off"
                value={prefix}
                onValueChange={setPrefix}
              />
            </Field>
            <Field
              label={intl.formatMessage(ownKnowledgeText.webDepth)}
              description={intl.formatMessage(ownKnowledgeText.webDepthHelp)}
              optional
            >
              <Input
                autoComplete="off"
                inputMode="numeric"
                value={depth}
                onValueChange={setDepth}
              />
            </Field>
            <Field
              label={intl.formatMessage(ownKnowledgeText.webPages)}
              description={intl.formatMessage(ownKnowledgeText.webPagesHelp)}
              optional
            >
              <Input
                autoComplete="off"
                inputMode="numeric"
                value={pages}
                onValueChange={setPages}
              />
            </Field>
          </>
        ) : (
          <>
            <Field
              label={intl.formatMessage(ownKnowledgeText.gitRepository)}
              description={intl.formatMessage(
                ownKnowledgeText.gitRepositoryHelp,
              )}
            >
              <Input
                autoComplete="off"
                spellCheck={false}
                value={repository}
                onValueChange={setRepository}
              />
            </Field>
            <Field
              label={intl.formatMessage(ownKnowledgeText.gitBranch)}
              description={intl.formatMessage(ownKnowledgeText.gitBranchHelp)}
              optional
            >
              <Input
                autoComplete="off"
                spellCheck={false}
                value={branch}
                onValueChange={setBranch}
              />
            </Field>
            <Field
              label={intl.formatMessage(ownKnowledgeText.gitInclude)}
              description={intl.formatMessage(ownKnowledgeText.gitGlobHelp)}
              optional
            >
              <Textarea
                rows={2}
                spellCheck={false}
                value={include}
                onChange={(event) => setInclude(event.target.value)}
              />
            </Field>
            <Field
              label={intl.formatMessage(ownKnowledgeText.gitExclude)}
              optional
            >
              <Textarea
                rows={2}
                spellCheck={false}
                value={exclude}
                onChange={(event) => setExclude(event.target.value)}
              />
            </Field>
          </>
        )}
        <Select
          variant="field"
          label={intl.formatMessage(ownKnowledgeText.sourceScheduleField)}
          value={schedule}
          onValueChange={(value) => setSchedule(value as SourceSchedule)}
          groups={[
            {
              label: "",
              options: [
                {
                  value: "manual",
                  label: intl.formatMessage(ownKnowledgeText.scheduleManual),
                },
                {
                  value: "daily",
                  label: intl.formatMessage(ownKnowledgeText.scheduleDaily),
                },
                {
                  value: "weekly",
                  label: intl.formatMessage(ownKnowledgeText.scheduleWeekly),
                },
              ],
            },
          ]}
        />
        <p className="m-0 text-caption text-subtle">
          {intl.formatMessage(
            web ? ownKnowledgeText.webPublic : ownKnowledgeText.gitPublic,
          )}
        </p>
        {error !== undefined && (
          <ErrorLine error={error} message={knowledgeErrorMessage(error)} />
        )}
        {problem && error === undefined && (
          <p className="m-0 text-caption text-subtle">{problem}</p>
        )}
      </form>
    </Dialog>
  );
}
