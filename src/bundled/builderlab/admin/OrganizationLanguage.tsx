import { useState } from "react";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../../i18n/intl";
import { Select } from "../../../shared/design-system/ui/Select";
import type { AdminClient } from "./client";
import { ErrorLine } from "./parts";
import { LANGUAGES } from "./schema";
import { useLoad } from "./use-load";
import { useSubmit } from "./use-submit";

const messages = defineMessages({
  label: {
    id: "admin.organization.defaultLanguage",
    defaultMessage: "Default language",
  },
  help: {
    id: "admin.organization.defaultLanguageHelp",
    defaultMessage:
      "The language of invitations, budget alerts and the texts agents post in channels.",
  },
  // A language is named in itself, so each person finds theirs.
  es: { id: "admin.organization.languageEs", defaultMessage: "Español" },
  en: { id: "admin.organization.languageEn", defaultMessage: "English" },
});

/** The organization's default language, which only an owner changes. It is
 * absent for everyone else, and while the server omits it (the organization
 * sync is off), so nothing is promised that the server cannot do. */
export function OrganizationLanguage({
  client,
  orgId,
}: {
  client: AdminClient;
  orgId: string;
}) {
  const intl = activeIntl();
  const { state } = useLoad(
    (signal) => client.organizationLanguage(orgId, signal),
    orgId,
  );
  const [chosen, setChosen] = useState<"es" | "en">();
  const { pending, error, run } = useSubmit();
  // A failed read is not an error of the panel: the control is just absent.
  if (state.kind !== "ready") return null;
  const { role, defaultLocale } = state.value;
  const current = chosen ?? defaultLocale;
  if (role !== "owner" || current === undefined) return null;
  return (
    <div className="grid gap-2">
      <Select
        variant="field"
        label={intl.formatMessage(messages.label)}
        description={intl.formatMessage(messages.help)}
        value={current}
        disabled={pending}
        onValueChange={(value) => {
          const next = LANGUAGES.find((language) => language === value);
          if (!next || next === current) return;
          void run(async (signal) => {
            const saved = await client.setOrganizationLanguage(
              orgId,
              next,
              signal,
            );
            setChosen(saved.defaultLocale);
          });
        }}
        groups={[
          {
            label: intl.formatMessage(messages.label),
            options: LANGUAGES.map((language) => ({
              value: language,
              label: intl.formatMessage(messages[language]),
            })),
          },
        ]}
      />
      {error !== undefined && <ErrorLine error={error} />}
    </div>
  );
}
