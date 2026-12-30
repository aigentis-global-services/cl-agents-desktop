import { expect, it } from "vitest";
import codes from "./error-codes.json";
import { hasErrorText } from "./errors";
import es from "./messages/es.json";

const services = Object.entries(codes.services);

it("has client text for every error code of BuilderLab and the runtime", () => {
  const missing = services.flatMap(([service, { codes: list }]) =>
    list
      .filter((code) => !hasErrorText(code))
      .map((code) => `${service}: ${code}`),
  );
  expect(missing).toEqual([]);
});

it("has client text for every error reason", () => {
  const missing = services.flatMap(([service, { reasons }]) =>
    reasons
      .filter(({ code, reason }) => !hasErrorText(`${code}.${reason}`))
      .map(({ code, reason }) => `${service}: ${code}.${reason}`),
  );
  expect(missing).toEqual([]);
});

it("has the Spanish text of every error code and reason", () => {
  const catalog: Record<string, string> = es;
  const keys = services.flatMap(([, { codes: list, reasons }]) => [
    ...list,
    ...reasons.map(({ code, reason }) => `${code}.${reason}`),
  ]);
  const missing = keys.filter((key) => !catalog[`errors.${key}`]);
  expect(missing).toEqual([]);
});
