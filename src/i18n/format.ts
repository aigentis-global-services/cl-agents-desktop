import type { FormatNumberOptions } from "@formatjs/intl";
import { activeIntl, formatLocale } from "./intl";
import { activeLanguage, activeLocale } from "./locale";

// Display formatting follows the UI language: `en-US` or `es-MX`.
// Machine formats (ISO dates, file names, parsed zone names) stay explicit
// at their call sites and say so.

export const formatNumber = (value: number, options?: FormatNumberOptions) =>
  activeIntl().formatNumber(value, options);

/** 12.4M, with one decimal at most. */
export const formatCompactNumber = (value: number) =>
  activeIntl().formatNumber(value, {
    notation: "compact",
    maximumFractionDigits: 1,
  });

/** An amount of USD (spend and budgets stay in USD, no conversion): `$1.00`
 * in English, `USD 1.00` in Spanish. */
export const formatUsd = (value: number, options?: FormatNumberOptions) =>
  activeIntl().formatNumber(value, {
    style: "currency",
    currency: "USD",
    currencyDisplay: activeLanguage() === "es" ? "code" : "symbol",
    ...options,
  });

/** A date in the device's time zone. A fresh formatter each time, since the
 * shared ones keep the zone they were made in and a device can change zone. */
export const formatDate = (
  value: Date | number,
  options?: Intl.DateTimeFormatOptions,
) =>
  new Intl.DateTimeFormat(formatLocale(activeLocale()), options).format(value);

/** "a, b, and c" or "a, b y c". */
export const formatList = (
  items: readonly string[],
  options?: Intl.ListFormatOptions,
) => activeIntl().formatList([...items], { type: "conjunction", ...options });
