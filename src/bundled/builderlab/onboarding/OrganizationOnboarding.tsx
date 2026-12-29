import { useEffect, useId, useRef, useState } from "react";
import { Button } from "../../../shared/design-system/ui/Button";
import { EmptyState } from "../../../shared/design-system/ui/EmptyState";
import { Field } from "../../../shared/design-system/ui/Field";
import { InlineHeader } from "../../../shared/design-system/ui/Header";
import { Input } from "../../../shared/design-system/ui/Input";
import {
  BuildingIcon,
  WarningCircleIcon,
} from "../../../shared/design-system/icons";
import { useIdempotencyKey } from "../admin/use-submit";
import {
  OnboardingError,
  type AccountStatus,
  type CreateResult,
  type OnboardingClient,
} from "./client";
import {
  PROVISIONING_GIVE_UP_MS,
  failureText,
  hostPreview,
  nameProblem,
  reasonText,
  retryDelayMs,
  slugProblem,
} from "./model";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { plain } from "../../../i18n/descriptors";

const messages = plain(
  defineMessages({
    typeAddress: {
      id: "onboarding.org.typeAddress",
      defaultMessage: "Type an address for your organization.",
    },
    chooseAnother: {
      id: "onboarding.org.chooseAnother",
      defaultMessage: "Choose another.",
    },
    ready: { id: "onboarding.org.ready", defaultMessage: "{name} is ready" },
    readyAt: {
      id: "onboarding.org.readyAt",
      defaultMessage: "Its first community, General, is at {host}.",
    },
    readySet: {
      id: "onboarding.org.readySet",
      defaultMessage: "Its first community, General, is set up.",
    },
    openGeneral: {
      id: "onboarding.org.openGeneral",
      defaultMessage: "Open General",
    },
    notIn: {
      id: "onboarding.org.notIn",
      defaultMessage: "You’re not in an organization yet",
    },
    notInHint: {
      id: "onboarding.org.notInHint",
      defaultMessage:
        "Ask an administrator of your organization to invite you. Once you accept, it appears here.",
    },
    settingUp: {
      id: "onboarding.org.settingUp",
      defaultMessage: "Setting up your organization. This takes a moment.",
    },
    slow: {
      id: "onboarding.org.slow",
      defaultMessage:
        "This is taking longer than expected. Try again; your details are kept.",
    },
    createTitle: {
      id: "onboarding.org.createTitle",
      defaultMessage: "Create your organization",
    },
    createHint: {
      id: "onboarding.org.createHint",
      defaultMessage:
        "Your account isn’t part of an organization yet. Create one to start a community for your team and agents.",
    },
    nameLabel: {
      id: "onboarding.org.nameLabel",
      defaultMessage: "Organization name",
    },
    addressLabel: {
      id: "onboarding.org.addressLabel",
      defaultMessage: "Address",
    },
    addressHint: {
      id: "onboarding.org.addressHint",
      defaultMessage:
        "Fixed once created: 3 to 30 lowercase letters and digits.",
    },
    checking: {
      id: "onboarding.org.checking",
      defaultMessage: "Checking the address…",
    },
    available: {
      id: "onboarding.org.available",
      defaultMessage: "This address is available.",
    },
    firstCommunity: {
      id: "onboarding.org.firstCommunity",
      defaultMessage: "Your first community will be at {preview}",
    },
    submit: {
      id: "onboarding.org.submit",
      defaultMessage: "Create organization",
    },
  }),
);

/** Waits `ms`, or rejects when `signal` aborts first. */
export function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

type Availability =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "free" }
  | { kind: "unavailable"; text: string };

/**
 * The first screen of an account that belongs to no organization: name it,
 * check its address as you type and create it. The address is the organization
 * slug, fixed once created, and the host shows where its first community will
 * live. Creation is repeated with one idempotency key until Colmenis answers
 * "ready", so a retry never makes a second organization.
 */
export function OrganizationOnboarding({
  client,
  status,
  suffix,
  onCreated,
  onOpenCommunity,
  pause = wait,
}: {
  client: OnboardingClient;
  status: AccountStatus;
  /** What follows the slug in a community host, such as
   * `relay.colmenis.ai`; absent when the build does not say. */
  suffix: string | undefined;
  /** Called once when the organization is ready. */
  onCreated?: ((result: CreateResult) => void) | undefined;
  onOpenCommunity?: ((host: string) => void) | undefined;
  /** Waits between repeats; replaced in tests. */
  pause?: (ms: number, signal: AbortSignal) => Promise<void>;
}) {
  const intl = activeIntl();
  const nameId = useId();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  // Until the person edits the address, it follows the name.
  const [typed, setTyped] = useState(false);
  const [availability, setAvailability] = useState<Availability>({
    kind: "idle",
  });
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState<string>();
  const [error, setError] = useState<string>();
  const [created, setCreated] = useState<CreateResult>();
  const idempotency = useIdempotencyKey();
  const lifetime = useRef(new AbortController());
  useEffect(() => {
    const controller = new AbortController();
    lifetime.current = controller;
    return () => controller.abort();
  }, []);
  const canCreate = status.canCreateOrganization;

  // The address follows the name through the server's suggestion.
  useEffect(() => {
    if (!canCreate || typed) return;
    if (nameProblem(name)) {
      setAvailability({ kind: "idle" });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setAvailability({ kind: "checking" });
      client.suggest({ name: name.trim() }, controller.signal).then(
        (suggestion) => {
          if (controller.signal.aborted) return;
          setSlug(suggestion.slug ?? "");
          setAvailability(
            suggestion.slug && suggestion.available
              ? { kind: "free" }
              : {
                  kind: "unavailable",
                  text:
                    reasonText(suggestion.slug ? suggestion.reason : null) ??
                    activeIntl().formatMessage(messages.typeAddress),
                },
          );
        },
        (failure: unknown) => {
          if (!controller.signal.aborted)
            setAvailability(
              failure instanceof OnboardingError &&
                failure.code === "rate_limited"
                ? {
                    kind: "unavailable",
                    text: failureText(
                      "rate_limited",
                      failure.retryAfterSeconds,
                    ),
                  }
                : { kind: "idle" },
            );
        },
      );
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [client, name, typed, canCreate]);

  // A typed address is checked as it is.
  useEffect(() => {
    if (!canCreate || !typed) return;
    const problem = slugProblem(slug);
    if (problem) {
      setAvailability({ kind: "unavailable", text: problem });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setAvailability({ kind: "checking" });
      client.suggest({ slug }, controller.signal).then(
        (suggestion) => {
          if (controller.signal.aborted) return;
          setAvailability(
            suggestion.available
              ? { kind: "free" }
              : {
                  kind: "unavailable",
                  text:
                    reasonText(suggestion.reason) ??
                    activeIntl().formatMessage(messages.chooseAnother),
                },
          );
        },
        (failure: unknown) => {
          if (!controller.signal.aborted)
            setAvailability(
              failure instanceof OnboardingError &&
                failure.code === "rate_limited"
                ? {
                    kind: "unavailable",
                    text: failureText(
                      "rate_limited",
                      failure.retryAfterSeconds,
                    ),
                  }
                : { kind: "idle" },
            );
        },
      );
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [client, slug, typed, canCreate]);

  if (created)
    return (
      <EmptyState
        icon={<BuildingIcon size={24} aria-hidden="true" />}
        title={intl.formatMessage(messages.ready, {
          name: created.organization.name,
        })}
        description={
          created.communityHost
            ? intl.formatMessage(messages.readyAt, {
                host: created.communityHost,
              })
            : intl.formatMessage(messages.readySet)
        }
        action={
          created.communityHost && onOpenCommunity ? (
            <Button
              variant="prominent"
              onClick={() => onOpenCommunity(created.communityHost ?? "")}
            >
              {intl.formatMessage(messages.openGeneral)}
            </Button>
          ) : undefined
        }
      />
    );

  if (!canCreate)
    return (
      <EmptyState
        icon={<BuildingIcon size={24} aria-hidden="true" />}
        title={intl.formatMessage(messages.notIn)}
        description={intl.formatMessage(messages.notInHint)}
      />
    );

  const problem = nameProblem(name) ?? slugProblem(slug);
  const preview = hostPreview(slug, suffix);

  const submit = async () => {
    if (problem || working) return;
    const body = { name: name.trim(), slug };
    const { signal } = lifetime.current;
    setWorking(true);
    setError(undefined);
    setNotice(undefined);
    const key = await idempotency.keyFor(body);
    const started = Date.now();
    let attempt = 0;
    for (;;) {
      let delay: number;
      try {
        const result = await client.create(
          { ...body, idempotencyKey: key },
          signal,
        );
        if (result.state === "created") {
          idempotency.forget();
          setNotice(undefined);
          setCreated(result);
          onCreated?.(result);
          return;
        }
        setNotice(intl.formatMessage(messages.settingUp));
        delay = retryDelayMs(result.retryAfterSeconds, attempt++);
      } catch (failure) {
        if (signal.aborted) return;
        if (failure instanceof OnboardingError && failure.retryable) {
          setNotice(failureText("temporarily_unavailable"));
          delay = retryDelayMs(failure.retryAfterSeconds, attempt++);
        } else {
          setNotice(undefined);
          const code =
            failure instanceof OnboardingError ? failure.code : "unknown";
          // A taken or reserved address is fixed in its field.
          if (code === "slug_taken" || code === "slug_reserved")
            setAvailability({ kind: "unavailable", text: failureText(code) });
          else
            setError(
              failureText(
                code,
                failure instanceof OnboardingError
                  ? failure.retryAfterSeconds
                  : undefined,
              ),
            );
          setWorking(false);
          return;
        }
      }
      if (Date.now() - started > PROVISIONING_GIVE_UP_MS) {
        setNotice(undefined);
        setError(intl.formatMessage(messages.slow));
        setWorking(false);
        return;
      }
      try {
        await pause(delay, signal);
      } catch {
        return;
      }
    }
  };

  return (
    <form
      className="grid gap-4"
      aria-label={intl.formatMessage(messages.createTitle)}
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <InlineHeader
        level={3}
        title={intl.formatMessage(messages.createTitle)}
        subtitle={intl.formatMessage(messages.createHint)}
      />
      <Field label={intl.formatMessage(messages.nameLabel)} controlId={nameId}>
        <Input
          id={nameId}
          autoComplete="off"
          value={name}
          maxLength={100}
          disabled={working}
          onValueChange={setName}
        />
      </Field>
      <Field
        label={intl.formatMessage(messages.addressLabel)}
        description={intl.formatMessage(messages.addressHint)}
        error={availability.kind === "unavailable" && availability.text}
      >
        <Input
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          value={slug}
          maxLength={30}
          disabled={working}
          onValueChange={(value) => {
            setTyped(true);
            setSlug(value.toLowerCase());
          }}
        />
      </Field>
      <p role="status" className="m-0 text-caption text-subtle">
        {availability.kind === "checking"
          ? intl.formatMessage(messages.checking)
          : availability.kind === "free"
            ? intl.formatMessage(messages.available)
            : ""}
        {preview && (
          <span className="block">
            {intl.formatMessage(messages.firstCommunity, { preview })}
          </span>
        )}
      </p>
      {notice && (
        <p role="status" className="m-0 text-body-sm">
          {notice}
        </p>
      )}
      {error !== undefined && (
        <p role="alert" className="error m-0 flex items-start gap-2">
          <WarningCircleIcon
            size={16}
            aria-hidden="true"
            className="mt-0.5 shrink-0"
          />
          <span className="min-w-0 wrap-anywhere">{error}</span>
        </p>
      )}
      <div>
        <Button
          type="submit"
          variant="prominent"
          loading={working}
          disabled={!!problem || working || availability.kind === "unavailable"}
        >
          {intl.formatMessage(messages.submit)}
        </Button>
      </div>
    </form>
  );
}
