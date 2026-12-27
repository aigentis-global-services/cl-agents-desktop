import { expect, it } from "vitest";
import { failureNotice } from "./failure-notice";

// As a gateway refused a model the account was not entitled to.
const INCIDENT =
  "API Error: 403 litellm.PermissionDeniedError: BedrockException - " +
  '{"message":"anthropic.claude-opus-5-5 is not available for this account"} ' +
  "LiteLLM: model group 'claude-opus-5-5' failed";

it.each([
  [INCIDENT, "el modelo configurado para este agente no está disponible"],
  [
    "Budget has been exceeded! Current cost: 12.5, Max budget: 10.0",
    "alcanzó su límite de uso",
  ],
  ["Usage credits required for 1M context", "alcanzó su límite de uso"],
  ["API Error: 529 overloaded_error", "está saturado"],
  ["429 Too Many Requests", "está saturado"],
  [
    "API Error: 401 OAuth access token has expired. Re-authenticate to continue.",
    "no pudo conectarse a su servicio de modelos",
  ],
  ["Error: Invalid API key", "no pudo conectarse a su servicio de modelos"],
  ["Authentication required", "no pudo conectarse a su servicio de modelos"],
  ["request timed out after 3 attempts", "tardó demasiado"],
  ["The session was closed", "error interno"],
  ["mcp: permission denied (os error 13)", "error interno"],
])("tells the channel what %j means, in Spanish", (error, says) => {
  expect(failureNotice(error)).toMatch(/^⚠️ No pude completar tu solicitud/);
  expect(failureNotice(error)).toContain(says);
});

it("asks the administrator for another model when the model is denied", () => {
  expect(failureNotice(INCIDENT)).toBe(
    "⚠️ No pude completar tu solicitud: el modelo configurado para este agente no está disponible en este momento. Pide a tu administrador que elija otro modelo.",
  );
});

it("never leaks the error, a provider, a status or JSON, whatever failed", () => {
  const errors = [
    INCIDENT,
    "Budget has been exceeded! Max budget: 10.0",
    "API Error: 529 overloaded_error",
    "401 invalid x-api-key",
    "request timed out",
    "Internal error: Request failed: connection refused (anthropic, openai)",
  ];
  for (const error of errors) {
    const notice = failureNotice(error).toLowerCase();
    for (const leaked of [
      "litellm",
      "bedrock",
      "anthropic",
      "openai",
      "claude",
      "goose",
      "nostr",
      "relay",
      "api error",
      "http",
      "403",
      "401",
      "429",
      "529",
      "{",
      "}",
      "connection refused",
    ])
      expect(notice, `${error} leaks ${leaked}`).not.toContain(leaked);
  }
});

it("speaks the language of the organization when it is not Spanish", () => {
  expect(failureNotice(INCIDENT, "en")).toBe(
    "⚠️ I couldn’t complete your request: the model set for this agent isn’t available right now. Ask your administrator to choose another model.",
  );
});
