import type { MessageDescriptor } from "react-intl";

// `defineMessages` records no values for a message, so formatting it with
// values does not type-check. These keep the declaration `defineMessages`
// (which `formatjs extract` reads) and hand back plain descriptors that take
// any values.

/** The descriptors of `defineMessages`, as plain ones. */
export const plain = <K extends string>(
  messages: Record<K, MessageDescriptor>,
): Record<K, MessageDescriptor> => messages;

/** The descriptor of `defineMessage`, as a plain one. */
export const plainMessage = (message: MessageDescriptor): MessageDescriptor =>
  message;
