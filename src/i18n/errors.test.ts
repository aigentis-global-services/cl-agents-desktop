import { expect, it } from "vitest";
import { errorMessage } from "./errors";
import { intlFor } from "./intl";

const es = intlFor("es");
const en = intlFor("en");

it("maps code and reason to client text, with the limit as a parameter", () => {
  const limit = { code: "limit_reached", reason: "max_agents_per_member" };
  expect(errorMessage(es, { ...limit, limit: 1, message: "ignored" })).toBe(
    "Llegaste al límite de 1 agente.",
  );
  expect(errorMessage(es, { ...limit, limit: 5 })).toBe(
    "Llegaste al límite de 5 agentes.",
  );
  expect(errorMessage(en, { ...limit, limit: 5 })).toBe(
    "You’ve reached the limit of 5 agents.",
  );
  expect(
    errorMessage(es, {
      code: "authorization_denied",
      reason: "agent_creation",
    }),
  ).toBe("No tienes permiso para crear agentes en esta comunidad.");
});

it("falls back from code and reason to code, then the server message", () => {
  // No text for this reason, but one for the code.
  expect(
    errorMessage(en, {
      code: "limit_reached",
      reason: "something_new",
      limit: 2,
    }),
  ).toBe("You’ve reached a limit.");
  expect(
    errorMessage(en, { code: "brand_new_code", message: "Server wording." }),
  ).toBe("Server wording.");
  expect(errorMessage(en, { code: "brand_new_code" })).toBe(
    "Something went wrong. Try again in a few minutes.",
  );
});
