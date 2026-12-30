import { expect, it } from "vitest";
import {
  checkLiterals,
  readBaseline,
  scanLiterals,
} from "./check-literals.mjs";

it("finds JSX text and label-like props set to a string, and nothing else", () => {
  const found = scanLiterals(
    "src/example/Example.tsx",
    `export const Example = ({ intl, name }) => (
  <section aria-label="Settings" className="grid gap-2" data-testid="example">
    <Button title={"Save"} onClick={save}>Save changes</Button>
    <Field placeholder={\`Name\`} label={intl.formatMessage(message)} />
    <p>{name}</p>
    <span> · </span>
    <Count value="42" label="12" />
  </section>
);`,
  );
  expect(found.map((item) => item.text)).toEqual([
    "Settings",
    "Save",
    "Save changes",
    "Name",
  ]);
});

it("keeps every migrated area at or under its baseline", () => {
  expect(checkLiterals(readBaseline())).toEqual([]);
});

it("reports an area that holds more literals than it is allowed", () => {
  const [error] = checkLiterals({
    // A test fixture: its English text is never shipped, so it keeps literals.
    areas: { "src/app/sidebar-plugin.fixture.tsx": 0 },
  });
  expect(error).toContain("hard-coded user-facing strings, 0 allowed");
});
