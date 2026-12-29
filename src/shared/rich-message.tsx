import { Children, type ReactNode } from "react";
import type { MessageDescriptor } from "react-intl";
import { activeRichIntl } from "../i18n/intl";

type RichValue = ReactNode | ((chunks: ReactNode[]) => ReactNode);

/** A message with embedded elements (`<b>…</b>`, links), as React nodes. One
 * message keeps the sentence whole for translation; `Children.toArray` gives
 * the pieces the keys `react-intl`'s hook adds, since `activeIntl()` works
 * without a provider. */
export function richMessage(
  descriptor: MessageDescriptor,
  values: Record<string, RichValue>,
): ReactNode {
  return Children.toArray(activeRichIntl().formatMessage(descriptor, values));
}
