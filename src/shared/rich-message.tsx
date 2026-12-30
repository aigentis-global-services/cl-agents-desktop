import { createElement, Fragment, type ReactNode } from "react";
import type { MessageDescriptor } from "react-intl";
import { activeRichIntl } from "../i18n/intl";

type RichValue = ReactNode | ((chunks: ReactNode[]) => ReactNode);

/** A message with embedded elements (`<b>…</b>`, links), as React nodes. One
 * message keeps the sentence whole for translation. The pieces are passed to
 * one fragment as separate children, so React needs no keys for them
 * (`Children.toArray` would still warn in development). */
export function richMessage(
  descriptor: MessageDescriptor,
  values: Record<string, RichValue>,
): ReactNode {
  const parts = [activeRichIntl().formatMessage(descriptor, values)].flat();
  return createElement(Fragment, null, ...parts);
}
