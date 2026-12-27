import {
  type MessageFormatElement,
  parse,
  TYPE,
} from "@formatjs/icu-messageformat-parser";
import { expect, it } from "vitest";
import en from "./messages/en.json";
import es from "./messages/es.json";
import { pseudoLocalize } from "./pseudo";

const catalogs = { en, es } as const;

/** Every argument name an ICU message uses, and the plural/select elements
 * that lack an `other` branch. */
function inspect(elements: MessageFormatElement[]) {
  const names = new Set<string>();
  const withoutOther: string[] = [];
  const visit = (items: MessageFormatElement[]) => {
    for (const element of items) {
      if (element.type === TYPE.pound || element.type === TYPE.literal)
        continue;
      names.add(element.value);
      if (element.type === TYPE.plural || element.type === TYPE.select) {
        if (!("other" in element.options)) withoutOther.push(element.value);
        for (const option of Object.values(element.options))
          visit(option.value);
      }
      if (element.type === TYPE.tag) visit(element.children);
    }
  };
  visit(elements);
  return { names: [...names].sort(), withoutOther };
}

it("has every English key in Spanish, and no extra", () => {
  const source = Object.keys(en);
  const translated = Object.keys(es);
  expect(source.filter((id) => !(id in es))).toEqual([]);
  expect(translated.filter((id) => !(id in en))).toEqual([]);
});

it("keeps each Spanish message's arguments and plural branches as the English source", () => {
  for (const [id, source] of Object.entries(en)) {
    const translation = (es as Record<string, string>)[id] ?? "";
    expect(translation.trim(), `${id} is empty in es`).not.toBe("");
    const a = inspect(parse(source));
    const b = inspect(parse(translation));
    expect(b.names, `${id} arguments`).toEqual(a.names);
    expect(a.withoutOther, `${id} (en) needs an other branch`).toEqual([]);
    expect(b.withoutOther, `${id} (es) needs an other branch`).toEqual([]);
  }
});

it("parses every message, and its pseudo-locale form", () => {
  for (const [locale, messages] of Object.entries(catalogs))
    for (const [id, message] of Object.entries(messages))
      expect(() => parse(message), `${locale} ${id}`).not.toThrow();
  for (const [id, message] of Object.entries(en))
    expect(inspect(parse(pseudoLocalize(message))).names, id).toEqual(
      inspect(parse(message)).names,
    );
});
