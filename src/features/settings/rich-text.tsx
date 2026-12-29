import { Children, type ReactNode } from "react";
import type { MessageDescriptor } from "react-intl";
import { activeRichIntl } from "../../i18n/intl";

type Chunks = (chunks: ReactNode[]) => ReactNode;

/** A message with embedded elements, as nodes: `<b>text</b>` in the message
 * calls the `b` function with its content. Values are the message's
 * arguments. The keys React needs on the pieces are added here. */
export function richMessage(
  descriptor: MessageDescriptor,
  values: Record<string, string | number | Chunks>,
): ReactNode {
  return Children.toArray(activeRichIntl().formatMessage(descriptor, values));
}
