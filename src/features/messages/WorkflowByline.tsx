import { Button } from "../../shared/design-system/ui/Button";
import { IconButton } from "../../shared/design-system/ui/IconButton";
import { InfoIcon } from "../../shared/design-system/icons";
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverPopup,
  PopoverTitle,
  PopoverDescription,
} from "../../shared/design-system/ui/Popover";
import { profileTarget } from "../profiles/target";
import styles from "./Messages.module.css";
import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import { activeIntl } from "../../i18n/intl";

const uiText = plain(
  defineMessages({
    workflow: {
      id: "messages.workflowByline.workflow",
      defaultMessage: "Workflow",
    },
    ownedBy: {
      id: "messages.workflowByline.ownedBy",
      defaultMessage: "owned by",
    },
    viewOwner: {
      id: "messages.workflowByline.viewOwner",
      defaultMessage: "View workflow owner {name} profile",
    },
    details: {
      id: "messages.workflowByline.details",
      defaultMessage: "Workflow message details",
    },
    title: {
      id: "messages.workflowByline.title",
      defaultMessage: "Workflow message",
    },
    description: {
      id: "messages.workflowByline.description",
      defaultMessage:
        "Sent automatically by a workflow. Its owner set it up but didn’t send this message personally.",
    },
  }),
);

export function WorkflowByline({
  ownerId,
  ownerName,
  canOpenLink,
  onOpenLink,
}: {
  ownerId: string;
  ownerName: string;
  canOpenLink?: ((url: string) => boolean) | undefined;
  onOpenLink(url: string): boolean;
}) {
  const target = profileTarget(ownerId);
  return (
    <span className={styles.workflowAttribution}>
      <strong className={styles.author}>
        {activeIntl().formatMessage(uiText.workflow)}
      </strong>
      <span className={styles.workflowOwner}>
        <span aria-hidden="true">· </span>
        {activeIntl().formatMessage(uiText.ownedBy)}{" "}
        {target && canOpenLink?.(target) ? (
          <Button
            variant="link"
            size="inline"
            aria-label={activeIntl().formatMessage(uiText.viewOwner, {
              name: ownerName,
            })}
            onClick={() => onOpenLink(target)}
          >
            {ownerName}
          </Button>
        ) : (
          ownerName
        )}
      </span>
      <PopoverRoot>
        <PopoverTrigger
          openOnHover="preview"
          render={
            <IconButton
              size="xs"
              variant="ghost"
              aria-label={activeIntl().formatMessage(uiText.details)}
              icon={<InfoIcon />}
            />
          }
        />
        <PopoverPopup size="compact">
          <PopoverTitle>
            {activeIntl().formatMessage(uiText.title)}
          </PopoverTitle>
          <PopoverDescription>
            {activeIntl().formatMessage(uiText.description)}
          </PopoverDescription>
        </PopoverPopup>
      </PopoverRoot>
    </span>
  );
}
