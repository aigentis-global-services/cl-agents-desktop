import type { ReactNode } from "react";
import { CopyLabel, useCopyFeedback } from "../../../shared/CopyFeedback";
import { writeClipboardText } from "../../../shared/clipboard";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import {
  CloudOffIcon,
  CopyIcon,
  WarningCircleIcon,
} from "../../../shared/design-system/icons";
import styles from "./Meter.module.css";
import { AdminApiError, adminErrorMessage, isUnavailable } from "./client";

/** A failure the person can act on, with the request's id for support. */
export function ErrorLine({
  error,
  message,
}: {
  error: unknown;
  /** Words for this failure where the general ones don't fit the action. */
  message?: string | undefined;
}) {
  const reference =
    error instanceof AdminApiError ? error.correlationId : undefined;
  return (
    <p role="alert" className="error m-0 flex items-start gap-2 break-words">
      <WarningCircleIcon
        size={16}
        aria-hidden="true"
        className="mt-0.5 shrink-0"
      />
      <span className="min-w-0 wrap-anywhere">
        {message ?? adminErrorMessage(error)}
        {reference && (
          <span className="block text-caption text-subtle">
            Reference {reference}
          </span>
        )}
      </span>
    </p>
  );
}

/** A load that failed: an unavailable service is said plainly, never faked. */
export function LoadFailure({
  error,
  onRetry,
  what,
}: {
  error: unknown;
  onRetry(): void;
  /** What could not be loaded, for the title: "workspaces". */
  what: string;
}) {
  if (isUnavailable(error))
    return (
      <EmptyState
        icon={<CloudOffIcon size={24} aria-hidden="true" />}
        title={
          error instanceof AdminApiError &&
          ["api_unavailable", "integrations_unavailable"].includes(error.code)
            ? "Not available yet"
            : `Couldn’t load ${what}`
        }
        description={adminErrorMessage(error)}
        action={<Button onClick={onRetry}>Try again</Button>}
      />
    );
  return (
    <div className="grid gap-3">
      <ErrorLine error={error} />
      <div>
        <Button onClick={onRetry}>Try again</Button>
      </div>
    </div>
  );
}

/** A value to read out and copy, such as the IDs a customer's AWS role needs. */
export function CopyValue({
  label,
  value,
  multiline = false,
}: {
  label: string;
  value: string;
  multiline?: boolean;
}) {
  const { copied, failed, copy, status } = useCopyFeedback({
    reportsRefusal: true,
  });
  return (
    <div className="grid gap-1">
      <span className="text-caption text-subtle">{label}</span>
      <div className="flex items-start gap-2">
        {multiline ? (
          <pre className="m-0 min-w-0 flex-1 select-all overflow-x-auto whitespace-pre-wrap break-all font-mono text-body-sm">
            {value}
          </pre>
        ) : (
          <code className="min-w-0 flex-1 select-all break-all font-mono text-body-sm">
            {value}
          </code>
        )}
        <Button
          size="sm"
          aria-label={`Copy ${label}`}
          focusableWhenDisabled
          disabled={copied}
          onClick={() => void copy(() => writeClipboardText(value))}
        >
          <CopyLabel
            label="Copy"
            icon={<CopyIcon size={16} aria-hidden="true" />}
            copied={copied}
            failed={failed}
          />
        </Button>
        {status}
      </div>
    </div>
  );
}

export function Facts({
  items,
}: {
  items: readonly { label: string; value: ReactNode }[];
}) {
  return (
    <dl className="m-0 grid gap-2 text-body-sm">
      {items.map(({ label, value }) => (
        <div key={label} className="flex flex-wrap gap-x-3">
          <dt className="min-w-32 text-subtle">{label}</dt>
          <dd className="m-0 min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A bar showing `value` out of `max`, for a spend against its budget. */
export function Meter({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  return (
    <meter
      aria-label={label}
      min={0}
      max={max}
      value={Math.min(value, max)}
      aria-valuenow={value}
      className={`${styles.meter} ${value > max ? styles.over : ""}`}
    />
  );
}
