import {
  type MessageFormatElement,
  parse,
  TYPE,
} from "@formatjs/icu-messageformat-parser";
import { printAST } from "@formatjs/icu-messageformat-parser/printer.js";

const ACCENTS: Record<string, string> = {
  a: "á",
  e: "é",
  i: "í",
  o: "ó",
  u: "ú",
  c: "ç",
  n: "ñ",
  y: "ý",
  A: "Á",
  E: "É",
  I: "Í",
  O: "Ó",
  U: "Ú",
};

/** A literal run with accents, and about 40% longer, so truncated layouts
 * show. Whitespace-only runs stay as they are. */
function pseudoText(text: string) {
  if (!/\S/.test(text)) return text;
  const accented = text.replace(
    /[a-zA-Z]/g,
    (letter) => ACCENTS[letter] ?? letter,
  );
  return `${accented}${"~".repeat(Math.ceil(text.length * 0.4))}`;
}

function map(elements: MessageFormatElement[]): MessageFormatElement[] {
  return elements.map((element): MessageFormatElement => {
    switch (element.type) {
      case TYPE.literal:
        return { ...element, value: pseudoText(element.value) };
      case TYPE.plural:
      case TYPE.select:
        return {
          ...element,
          options: Object.fromEntries(
            Object.entries(element.options).map(([key, option]) => [
              key,
              { ...option, value: map(option.value) },
            ]),
          ),
        } as MessageFormatElement;
      case TYPE.tag:
        return { ...element, children: map(element.children) };
      default:
        return element;
    }
  });
}

/** The pseudo-locale (`en-XA`) form of an ICU message: accented, longer text
 * around the same arguments. Development builds use it to make text that has
 * no catalog entry, and layouts that cannot grow, visible. */
export function pseudoLocalize(message: string): string {
  const literal = (value: string): MessageFormatElement => ({
    type: TYPE.literal,
    value,
  });
  return printAST([literal("["), ...map(parse(message)), literal("]")]);
}
