import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useConversationPresentation } from "../conversation/ConversationPresentation";
import { FlagIcon } from "../../shared/design-system/icons";
import { Button } from "../../shared/design-system/ui/Button";
import { Dialog } from "../../shared/design-system/ui/Dialog";
import { Field } from "../../shared/design-system/ui/Field";
import { Radio, RadioGroup } from "../../shared/design-system/ui/RadioGroup";
import { Textarea } from "../../shared/design-system/ui/Textarea";
import type { ReportType } from "../relay/messages";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    spam: { id: "messages.reportDialog.spam", defaultMessage: "Spam" },
    profanity: {
      id: "messages.reportDialog.profanity",
      defaultMessage: "Profanity or hate speech",
    },
    nudity: {
      id: "messages.reportDialog.nudity",
      defaultMessage: "Nudity or sexual content",
    },
    impersonation: {
      id: "messages.reportDialog.impersonation",
      defaultMessage: "Impersonation",
    },
    malware: {
      id: "messages.reportDialog.malware",
      defaultMessage: "Malware or scam",
    },
    illegal: {
      id: "messages.reportDialog.illegal",
      defaultMessage: "Illegal content",
    },
    other: { id: "messages.reportDialog.other", defaultMessage: "Other" },
    failed: {
      id: "messages.reportDialog.failed",
      defaultMessage: "Failed to submit report. Try again.",
    },
    submitting: {
      id: "messages.reportDialog.submitting",
      defaultMessage: "Submitting report…",
    },
    review: {
      id: "messages.reportDialog.review",
      defaultMessage: "Review report",
    },
    title: {
      id: "messages.reportDialog.title",
      defaultMessage: "Report message",
    },
    description: {
      id: "messages.reportDialog.description",
      defaultMessage:
        "Reports go to this community's moderators for review. The author is not notified of who reported them.",
    },
    cancel: { id: "messages.reportDialog.cancel", defaultMessage: "Cancel" },
    submit: {
      id: "messages.reportDialog.submit",
      defaultMessage: "Submit report",
    },
    reason: { id: "messages.reportDialog.reason", defaultMessage: "Reason" },
    context: {
      id: "messages.reportDialog.context",
      defaultMessage: "Additional context (optional)",
    },
    placeholder: {
      id: "messages.reportDialog.placeholder",
      defaultMessage: "Add anything that helps moderators...",
    },
  }),
);

/** Same order and copy as Colmenis desktop; `other` reads as the fallback. */
const CATEGORIES: readonly (readonly [ReportType, (typeof uiText)["spam"]])[] =
  [
    ["spam", uiText.spam],
    ["profanity", uiText.profanity],
    ["nudity", uiText.nudity],
    ["impersonation", uiText.impersonation],
    ["malware", uiText.malware],
    ["illegal", uiText.illegal],
    ["other", uiText.other],
  ];

/** Retain submitted work when its modal presentation is dismissed. */
export function ReportMessageDialog({
  report,
  close,
  finalFocus,
}: {
  report(type: ReportType, note: string): Promise<void>;
  close(submitted: boolean): void;
  finalFocus?: RefObject<HTMLElement | null>;
}) {
  const formId = useId();
  const reason = useRef<HTMLButtonElement>(null);
  const active = useConversationPresentation();
  const [present, setPresent] = useState(true);
  if (!active && present) setPresent(false);
  const [category, setCategory] = useState<ReportType | null>(null);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    // Only unsubmitted forms may be discarded; a dispatched report must settle.
    if (!active && !pending && !error) close(false);
  }, [active, pending, error, close]);
  const submit = async () => {
    if (!active || !present || !category || pending) return;
    setPending(true);
    setError("");
    try {
      await report(category, note);
      close(true);
    } catch {
      setError(activeIntl().formatMessage(uiText.failed));
      setPending(false);
    }
  };
  if (!active) return null;
  if (!present)
    return pending ? (
      <p role="status">{activeIntl().formatMessage(uiText.submitting)}</p>
    ) : (
      <div>
        <p role="alert">{error}</p>
        <Button onClick={() => setPresent(true)}>
          {activeIntl().formatMessage(uiText.review)}
        </Button>
      </div>
    );
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) close(false);
      }}
      dismissOnOutsideClick={false}
      preventClose={pending}
      finalFocus={finalFocus}
      initialFocus={(type) =>
        type === "touch" || window.matchMedia?.("(pointer: coarse)").matches
          ? (reason.current?.closest<HTMLElement>('[role="dialog"]') ?? null)
          : reason.current
      }
      title={
        <span className="flex items-center gap-2">
          <FlagIcon size={16} aria-hidden="true" />
          {activeIntl().formatMessage(uiText.title)}
        </span>
      }
      description={activeIntl().formatMessage(uiText.description)}
      actions={
        <>
          <Button disabled={pending} onClick={() => close(false)}>
            {activeIntl().formatMessage(uiText.cancel)}
          </Button>
          <Button
            variant="prominent"
            type="submit"
            form={formId}
            disabled={!category}
            loading={pending}
          >
            {activeIntl().formatMessage(uiText.submit)}
          </Button>
        </>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void submit();
        }}
      >
        <Field
          label={activeIntl().formatMessage(uiText.reason)}
          error={error || undefined}
        >
          <RadioGroup<ReportType | null>
            name="report-reason"
            value={category}
            disabled={pending}
            onValueChange={setCategory}
          >
            {CATEGORIES.map(([value, label], index) => (
              <Radio
                ref={index === 0 ? reason : undefined}
                key={value}
                value={value}
                label={activeIntl().formatMessage(label)}
              />
            ))}
          </RadioGroup>
        </Field>
        <Field label={activeIntl().formatMessage(uiText.context)}>
          <Textarea
            rows={3}
            placeholder={activeIntl().formatMessage(uiText.placeholder)}
            value={note}
            disabled={pending}
            onChange={(event) => setNote(event.target.value)}
          />
        </Field>
      </form>
    </Dialog>
  );
}
