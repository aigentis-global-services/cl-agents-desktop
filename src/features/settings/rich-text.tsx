import { createElement, Fragment, type ReactNode } from "react";
import type { MessageDescriptor } from "react-intl";
import { activeRichIntl } from "../../i18n/intl";

type Chunks = (chunks: ReactNode[]) => ReactNode;

/** A message with embedded elements, as nodes: `<b>text</b>` in the message
 * calls the `b` function with its content. Values are the message's
 * arguments. The pieces are passed to one fragment as separate children, so
 * React needs no keys for them (`Children.toArray` would still warn in
 * development). */
export function richMessage(
  descriptor: MessageDescriptor,
  values: Record<string, string | number | Chunks>,
): ReactNode {
  const parts = [activeRichIntl().formatMessage(descriptor, values)].flat();
  return createElement(Fragment, null, ...parts);
}
