import { expect, it } from "vitest";
import { buildClaude } from "./export-claude-session.mjs";
import { eventBody } from "../src/features/agent-harness/turn-records.ts";

const event = {
  id: "e".repeat(64),
  pubkey: "b".repeat(64),
  kind: 9,
  created_at: 1,
  content: "hi",
  tags: [],
};
const user = (body) => ({
  type: "user",
  timestamp: "2026-10-31T12:00:00Z",
  message: { role: "user", content: body },
});
// The request a turn shows, or undefined when it shows its whole body.
const shown = (body) => {
  const [row] = buildClaude([user(body)]).entries;
  return row.html.includes("Colmenis turn") ? row.preview : undefined;
};

it("shows the request of an exact-record event, in a turn or a steer", () => {
  for (const tag of [
    "colmenis-event",
    "new-message-arrived-while-you-were-working",
  ])
    expect(
      shown(
        `<context>\nChannel: dev\n</context>\n\n<${tag}>\n${eventBody(event, "fix <it>")}\n</${tag}>`,
      ),
    ).toBe("fix <it>");
});

it("shows a request holding a line or paragraph separator", () => {
  for (const request of ["a\u2028b", "a\u2029b"])
    expect(
      shown(
        `<colmenis-event>\n${eventBody(event, request)}\n</colmenis-event>`,
      ),
    ).toBe(request);
});

it("shows older events by their content", () => {
  expect(
    shown(
      '<colmenis-event type="mention">\nContent: old one\nTags: []\n</colmenis-event>',
    ),
  ).toBe("old one");
});

it("leaves a Request line in other text alone, and does not throw on one", () => {
  for (const body of [
    'please check\nRequest: "foo"\nthanks',
    'Request: "\\q"',
    `<colmenis-event>\n{"id":"x"}\nRequest: "foo"\n</colmenis-event>`,
    `<colmenis-event>\n${JSON.stringify(event)}\nRequest: "\\q"\n</colmenis-event>`,
  ]) {
    expect(shown(body)).toBeUndefined();
  }
});
