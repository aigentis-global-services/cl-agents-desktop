import { useEffect, useRef, useState } from "react";
import { AlertDialog } from "../../shared/design-system/ui/AlertDialog";
import { Button } from "../../shared/design-system/ui/Button";
import { importLegacyCommunities } from "./legacy-communities";
import type { Communities } from "./service";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: {
      id: "onboarding.legacyCommunities.title",
      defaultMessage: "Import communities from old Colmenis?",
    },
    description: {
      id: "onboarding.legacyCommunities.description",
      defaultMessage:
        "Add these saved communities to your list and account. This may restore communities you previously removed.",
    },
    skip: {
      id: "onboarding.legacyCommunities.skip",
      defaultMessage: "Skip import",
    },
    import: {
      id: "onboarding.legacyCommunities.import",
      defaultMessage: "Import communities",
    },
    list: {
      id: "onboarding.legacyCommunities.list",
      defaultMessage: "Communities to import",
    },
  }),
);

/** Old storage cannot distinguish a removed community from a new one. */
export function LegacyCommunityImport({
  communities,
}: {
  communities: Communities;
}) {
  const [request, setRequest] = useState<{
    origins: string[];
    resolve(approved: boolean): void;
  }>();
  const proceed = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    let answer: ((approved: boolean) => void) | undefined;
    const dispose = importLegacyCommunities(
      communities,
      (origins) =>
        new Promise<boolean>((resolve) => {
          answer = resolve;
          setRequest({ origins, resolve });
        }),
    );
    return () => {
      dispose();
      answer?.(false);
    };
  }, [communities]);
  if (!request) return null;
  const intl = activeIntl();
  const respond = (approved: boolean) => {
    setRequest(undefined);
    request.resolve(approved);
  };
  return (
    <AlertDialog
      title={intl.formatMessage(messages.title)}
      description={intl.formatMessage(messages.description)}
      initialFocus={proceed}
      onClose={() => respond(false)}
      actions={
        <>
          <Button type="button" onClick={() => respond(false)}>
            {intl.formatMessage(messages.skip)}
          </Button>
          <Button
            ref={proceed}
            type="button"
            variant="prominent"
            onClick={() => respond(true)}
          >
            {intl.formatMessage(messages.import)}
          </Button>
        </>
      }
    >
      <ul
        aria-label={intl.formatMessage(messages.list)}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: The bounded list must support keyboard scrolling.
        tabIndex={0}
        className="max-h-48 overflow-y-auto break-words text-body-sm"
      >
        {request.origins.map((origin) => (
          <li key={origin}>{origin}</li>
        ))}
      </ul>
    </AlertDialog>
  );
}
