import { ArrowLeftIcon } from "../../shared/design-system/icons";
import {
  IconButton,
  type IconButtonProps,
} from "../../shared/design-system/ui/IconButton";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    back: { id: "onboarding.back", defaultMessage: "Back" },
  }),
);

export function OnboardingBack({
  "aria-label": label,
  ...props
}: Omit<IconButtonProps, "icon" | "emoji" | "aria-label"> & {
  "aria-label"?: string;
}) {
  const intl = activeIntl();
  return (
    <IconButton
      {...props}
      aria-label={label ?? intl.formatMessage(messages.back)}
      icon={<ArrowLeftIcon />}
      size="lg"
      shape="round"
      variant="subtle"
      data-onboarding-back=""
    />
  );
}
