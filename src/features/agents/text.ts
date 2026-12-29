import { createElement, Fragment, type ReactNode } from "react";
import type { MessageDescriptor } from "react-intl";
import { activeIntl, activeRichIntl } from "../../i18n/intl";

// Text for the Agents screens, in the language of the UI now. `t` is for plain
// text, `rich` for a sentence with embedded elements (a link, bold text): one
// message, with the elements passed as values or as `<tag>…</tag>` functions.

type Values = Record<string, string | number | boolean | null | undefined>;
type RichValues = Record<
  string,
  ReactNode | ((chunks: ReactNode[]) => ReactNode)
>;

export const t = (descriptor: MessageDescriptor, values?: Values): string =>
  activeIntl().formatMessage(descriptor, values);

export const rich = (
  descriptor: MessageDescriptor,
  values: RichValues,
): ReactNode => {
  const out = activeRichIntl().formatMessage(descriptor, values);
  return Array.isArray(out) ? createElement(Fragment, null, ...out) : out;
};
