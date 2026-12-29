import type { PluginModule } from "../../plugins/api";
import { ChatCircleIcon } from "../../shared/design-system/icons";
import { FeedbackDialog } from "./FeedbackDialog";
import { defineMessages } from "react-intl";
import { activeIntl } from "../../i18n/intl";
import { plain } from "../../i18n/descriptors";

const messages = plain(
  defineMessages({
    title: { id: "feedback.send", defaultMessage: "Send feedback" },
  }),
);

export const inject = ["accountActions", "relay"];
export const apply: PluginModule["apply"] = (ctx) => {
  const relay = ctx.relay;
  ctx.accountActions.register({
    id: "send",
    title: activeIntl().formatMessage(messages.title),
    icon: <ChatCircleIcon size={17} />,
    component: (props) => <FeedbackDialog {...props} relay={relay} />,
  });
};
