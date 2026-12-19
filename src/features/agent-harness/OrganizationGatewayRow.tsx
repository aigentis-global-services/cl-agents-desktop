import { useEffect, useState } from "react";
import { PreferenceRow } from "../../shared/design-system/ui/PreferenceRow";
import { SettingsGroup } from "../../shared/design-system/ui/SettingsGroup";
import {
  organizationBuild,
  orgGatewayStatus,
  refusal,
  type OrgGatewayStatus,
} from "./org-gateway";

/** Where an organization's agents get their model: its AI gateway, with the
 * person's own key, instead of the person's own Claude or provider setup.
 * Nothing in a build without an organization. */
export function OrganizationGatewayRow() {
  const [status, setStatus] = useState<OrgGatewayStatus>();
  const shown = organizationBuild();
  useEffect(() => {
    if (!shown) return;
    let current = true;
    void orgGatewayStatus().then((next) => current && setStatus(next));
    return () => {
      current = false;
    };
  }, [shown]);
  if (!shown) return null;
  const why = status && refusal(status);
  const budget = status?.monthlyBudgetUsd;
  const count = status?.models?.length ?? 0;
  return (
    <SettingsGroup>
      <PreferenceRow
        title="Organization AI gateway"
        subtitle={
          !status
            ? "Checking…"
            : why
              ? why
              : `Your organization's agents use its AI gateway with your own key, instead of your own Claude setup or provider keys: ${count} ${count === 1 ? "model" : "models"}${budget === undefined ? "" : `, $${budget} a month`}.`
        }
      />
    </SettingsGroup>
  );
}
