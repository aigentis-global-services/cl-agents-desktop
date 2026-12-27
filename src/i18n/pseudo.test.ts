import { parse, TYPE } from "@formatjs/icu-messageformat-parser";
import { createIntl } from "@formatjs/intl";
import { expect, it } from "vitest";
import { pseudoLocalize } from "./pseudo";

const source =
  "Hello {name}, you have {count, plural, one {# agent} other {# agents}}.";

it("accents and lengthens the text but keeps every argument working", () => {
  const pseudo = pseudoLocalize(source);
  expect(pseudo).not.toContain("Hello");
  expect(pseudo.length).toBeGreaterThan(source.length);
  expect(pseudoLocalize("Settings").length).toBeGreaterThanOrEqual(8 * 1.4);
  const names = (ast: ReturnType<typeof parse>): string[] =>
    ast.flatMap((element) =>
      element.type === TYPE.plural
        ? [
            element.value,
            ...Object.values(element.options).flatMap((option) =>
              names(option.value),
            ),
          ]
        : element.type === TYPE.argument
          ? [element.value]
          : [],
    );
  expect(names(parse(pseudo)).sort()).toEqual(names(parse(source)).sort());
  const text = createIntl({
    locale: "en",
    messages: { m: pseudo },
  }).formatMessage({ id: "m" }, { name: "Ana", count: 2 });
  expect(text).toContain("Ana");
  expect(text).toContain("2");
});
