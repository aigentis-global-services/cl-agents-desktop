import type { IntlShape } from "@formatjs/intl";
import { Fragment, type ReactNode } from "react";
import type { MessageDescriptor } from "react-intl";

const MARK = "\u0001";

/**
 * A message with elements in it (a code sample, a link) as a whole sentence.
 * `{name}` placeholders in the message are replaced by `parts[name]`; the
 * translation may move them. `values` fills ordinary arguments.
 */
export function richMessage(
  intl: IntlShape<string>,
  descriptor: MessageDescriptor,
  parts: Record<string, ReactNode>,
  values: Record<string, string | number> = {},
): ReactNode {
  const marks = Object.fromEntries(
    Object.keys(parts).map((name) => [name, `${MARK}${name}${MARK}`]),
  );
  const text = intl.formatMessage(descriptor, { ...values, ...marks });
  return text.split(MARK).map((piece, index) =>
    index % 2 === 1 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the pieces are positional and never reorder
      <Fragment key={index}>{parts[piece]}</Fragment>
    ) : (
      piece
    ),
  );
}
