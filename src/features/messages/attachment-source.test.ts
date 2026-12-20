import { expect, it } from "vitest";
import { isNativeMediaSource } from "./attachment-source";

const media = `https://relay.test/media/${"a".repeat(64)}.thumb.jpg`;
it.each(["colmenis-media://localhost", "http://colmenis-media.localhost"])(
  "recognizes exact %s media sources",
  (origin) => {
    expect(isNativeMediaSource(`${origin}/${encodeURIComponent(media)}`)).toBe(
      true,
    );
    expect(
      isNativeMediaSource(`${origin}/${encodeURIComponent(media)}?channel=c`),
    ).toBe(true);
  },
);
it.each([
  `colmenis-media://evil.test/${encodeURIComponent(media)}`,
  `https://colmenis-media.localhost/${encodeURIComponent(media)}`,
  `http://colmenis-media.localhost.evil.test/${encodeURIComponent(media)}`,
  `colmenis-media://localhost:123/${encodeURIComponent(media)}`,
  `colmenis-media://localhost/${encodeURIComponent(media)}?url=evil`,
  `colmenis-media://localhost/${encodeURIComponent(media)}?channel=c&url=evil`,
  `colmenis-media://localhost/${encodeURIComponent(media)}#fragment`,
  `colmenis-media://localhost/${encodeURIComponent("https://relay.test/other")}`,
  `colmenis-media://localhost/${encodeURIComponent("https://evil.test/media/../../../secret")}`,
  `colmenis-media://localhost/${encodeURIComponent(`http://relay.test/media/${"a".repeat(64)}`)}`,
  `colmenis-media://localhost/${encodeURIComponent(`https://user:pass@relay.test/media/${"a".repeat(64)}`)}`,
  "colmenis-media://localhost/%invalid",
  "javascript:alert(1)",
])("rejects untrusted native lookalike %s", (source) => {
  expect(isNativeMediaSource(source)).toBe(false);
});
