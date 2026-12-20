import { expect, it } from "vitest";
import {
  colmenisLinkKind,
  colmenisLinkTarget,
  isColmenisLink,
  parseColmenisLink,
} from "./colmenis-links";
import { deepLinkStep } from "./deep-links";
import { newMessageTarget } from "../channel-navigation/routes";
import { newMessageLink } from "../direct-messages/message-person";

const scope = {
  viewer: "a".repeat(64),
  communityOrigin: "https://community.example",
};
const example =
  "colmenis://message?channel=c89a3185-29c5-40db-8284-054536d98b09&id=9a77911a6e94147b1ce2cdb3c4e87046c67a29f29f3dd25626134621a5f6924b";
it("resolves the desktop channel/message alias, including UUID v7 and uppercase event IDs", () => {
  const channelId = "018fdb5d-3a64-7c35-b5f9-4a23e1f9d2d9";
  const href = `colmenis://channel/${channelId}/${"B".repeat(64)}`;
  expect(colmenisLinkKind(href)).toBe("message");
  expect(colmenisLinkTarget(href, scope)).toEqual({
    version: 1,
    kind: "conversation",
    scope,
    channelId,
    messageId: "b".repeat(64),
    messageLink: true,
  });
  expect(
    deepLinkStep(href, {
      viewer: scope.viewer,
      selected: scope.communityOrigin,
    }),
  ).toEqual({ open: colmenisLinkTarget(href, scope) });
});
it("recognizes the reported message link and binds it to the receiving community and viewer", () => {
  expect(colmenisLinkKind(example)).toBe("message");
  expect(colmenisLinkTarget(example, scope)).toEqual({
    version: 1,
    kind: "conversation",
    scope,
    channelId: "c89a3185-29c5-40db-8284-054536d98b09",
    messageId:
      "9a77911a6e94147b1ce2cdb3c4e87046c67a29f29f3dd25626134621a5f6924b",
    messageLink: true,
  });
  expect(colmenisLinkKind(`${example}&thread=${"b".repeat(64)}`)).toBe(
    "thread",
  );
});
it("supports channel links and binds them to the receiving community", () => {
  expect(colmenisLinkKind("colmenis://channel/general")).toBe("channel");
  expect(colmenisLinkTarget("colmenis://channel/general", scope)).toEqual({
    version: 1,
    kind: "conversation",
    scope,
    channelId: "general",
  });
});
it("does not treat the retired colmenis://open locator as a Colmenis link, however well-formed", () => {
  // A JSON navigation target behind `colmenis://open?target=` was this app's own
  // in-app locator. It is not a Colmenis link form and is now an unknown host.
  const home =
    "colmenis://open?target=%7B%22version%22%3A1%2C%22kind%22%3A%22home%22%7D";
  const scoped = `colmenis://open?target=%7B%22version%22%3A1%2C%22kind%22%3A%22conversation%22%2C%22scope%22%3A%7B%22communityOrigin%22%3A%22https%3A%2F%2Fother.example%22%7D%2C%22channelId%22%3A%22design%22%2C%22messageId%22%3A%22${"b".repeat(64)}%22%7D`;
  for (const href of [home, scoped]) {
    expect(isColmenisLink(href)).toBe(true);
    expect(parseColmenisLink(href)).toBeNull();
    expect(colmenisLinkKind(href)).toBeNull();
    expect(colmenisLinkTarget(href, scope)).toBeNull();
  }
});
it("ignores query parameters outside the Colmenis link grammar, as the original desktop client does", () => {
  const thread = "b".repeat(64);
  const parsed = {
    format: "legacy",
    channelId: "c89a3185-29c5-40db-8284-054536d98b09",
    messageId:
      "9a77911a6e94147b1ce2cdb3c4e87046c67a29f29f3dd25626134621a5f6924b",
  };
  const withUnknown = `${example}&thread=${thread}&foo=bar`;
  expect(parseColmenisLink(withUnknown)).toEqual({
    ...parsed,
    threadRootId: thread,
  });
  expect(colmenisLinkKind(withUnknown)).toBe("thread");
  expect(
    deepLinkStep(withUnknown, {
      viewer: scope.viewer,
      selected: scope.communityOrigin,
    }),
  ).toEqual({
    open: {
      version: 1,
      kind: "conversation",
      scope,
      channelId: parsed.channelId,
      messageId: parsed.messageId,
      threadRootId: thread,
      messageLink: true,
    },
  });
  // Unknown keys are dropped with their values and repeats, wherever they sit.
  expect(parseColmenisLink(`${example}&foo=1&foo=2`)).toEqual(parsed);
  expect(parseColmenisLink(`${example}&viewer=${"b".repeat(64)}`)).toEqual(
    parsed,
  );
  expect(
    parseColmenisLink(
      `colmenis://message?foo=bar&channel=${parsed.channelId}&relay=evil&id=${parsed.messageId}`,
    ),
  ).toEqual(parsed);
  // The channel forms carry everything in the path and ignore any query.
  expect(parseColmenisLink("colmenis://channel/general?relay=evil")).toEqual({
    format: "legacy",
    channelId: "general",
  });
  expect(
    parseColmenisLink(`colmenis://channel/general/${thread}?foo=bar`),
  ).toEqual({
    format: "legacy",
    channelId: "general",
    messageId: thread,
  });
  // A duplicated known key is ambiguous and still rejects.
  expect(
    parseColmenisLink(
      `colmenis://message?channel=a&channel=b&id=${parsed.messageId}`,
    ),
  ).toBeNull();
  expect(
    parseColmenisLink(`${example}&thread=${thread}&thread=${thread}`),
  ).toBe(null);
});
it.each([
  "colmenis://channel/",
  "colmenis://channel/general/extra",
  "colmenis://channel/general/",
  `colmenis://channel/general/${"a".repeat(64)}/extra`,
  `colmenis://channel/general%2F${"a".repeat(64)}`,
  "colmenis://channel/%2Fprivate",
  "colmenis://channel/%ZZ",
  "colmenis://user@channel/general",
  "colmenis://channel:443/general",
  "colmenis://join?relay=example",
  "javascript:alert(1)",
])("leaves unsupported or malformed links inert: %s", (href) => {
  expect(parseColmenisLink(href)).toBeNull();
});
it("classifies the colmenis scheme case-insensitively, matching URL normalization", () => {
  // The activation boundaries must agree with parseColmenisLink, which normalizes
  // the scheme via `new URL`; a mixed-case link must not fall through to
  // external `_blank` handling.
  expect(isColmenisLink("colmenis://channel/general")).toBe(true);
  expect(isColmenisLink("COLMENIS://channel/general")).toBe(true);
  expect(isColmenisLink("Colmenis://message?channel=general&id=x")).toBe(true);
  expect(isColmenisLink(example)).toBe(true);
  expect(isColmenisLink("https://example.com")).toBe(false);
  expect(isColmenisLink("javascript:alert(1)")).toBe(false);
  expect(isColmenisLink("not a url")).toBe(false);
});

it("accepts the Windows root slash without changing message or thread targets", () => {
  for (const suffix of ["", `&thread=${"b".repeat(64)}`]) {
    const canonical = `${example}${suffix}`;
    const windows = canonical.replace("message?", "message/?");
    expect(parseColmenisLink(windows)).toEqual(parseColmenisLink(canonical));
    expect(colmenisLinkTarget(windows, scope)).toEqual(
      colmenisLinkTarget(canonical, scope),
    );
    expect(colmenisLinkKind(windows)).toBe(suffix ? "thread" : "message");
    expect(
      parseColmenisLink(windows.replace("colmenis:", "COLMENIS:")),
    ).toEqual(parseColmenisLink(canonical));
  }
});
it.each(["", "/"])("keeps message validation with path %j", (path) => {
  const query = `channel=general&id=${"a".repeat(64)}`;
  for (const url of [
    `colmenis://message${path}?${query}&id=${"b".repeat(64)}`,
    `colmenis://message${path}?${query}&channel=other`,
    `colmenis://message${path}?${query}&thread=${"b".repeat(64)}&thread=${"b".repeat(64)}`,
    `colmenis://message${path}?${query}#fragment`,
    `colmenis://message:443${path}?${query}`,
    `colmenis://user@message${path}?${query}`,
    `colmenis://message${path}?channel=general&id=bad`,
    `colmenis://message${path}?id=${"a".repeat(64)}`,
    `colmenis://message${path}?${query}&thread=bad`,
  ])
    expect(parseColmenisLink(url), url).toBeNull();
});
it.each(["//", "/extra", "/%2F", "/./", "/extra/..", "/%2e/"])(
  "rejects non-root message path %j",
  (path) => {
    expect(
      parseColmenisLink(example.replace("message?", `message${path}?`)),
    ).toBeNull();
  },
);

const pluginRepository = "ssh://git@github.com/example/plugin.git";
const pluginLink = `colmenis://plugin-install?repository=${encodeURIComponent(pluginRepository)}&ref=release%2Fstable`;
it("opens Git plugin links in Settings without a community or account", () => {
  const target = {
    version: 1,
    kind: "settings",
    section: "plugins",
    pluginImport: { repository: pluginRepository, reference: "release/stable" },
  };
  expect(colmenisLinkKind(pluginLink)).toBe("plugin");
  expect(colmenisLinkTarget(pluginLink, scope)).toEqual(target);
  expect(deepLinkStep(pluginLink, { selected: null })).toEqual({
    open: target,
  });
  expect(
    colmenisLinkTarget(
      pluginLink.replace("plugin-install?", "plugin-install/?"),
      scope,
    ),
  ).toEqual(target);
  expect(
    colmenisLinkTarget(`${pluginLink}&enable=true&enable=false`, scope),
  ).toEqual(target);
});
it.each([
  "colmenis://plugin-install",
  `${pluginLink}&ref=other`,
  `${pluginLink}&repository=https://example.com/plugin`,
  pluginLink.replace("plugin-install?", "plugin-install/other?"),
  pluginLink.replace("plugin-install?", "plugin-install/other/../?"),
  ...[
    "file:///tmp/plugin",
    "http://example.com/plugin",
    "https://user:secret@example.com/plugin",
    "https://example.com/plugin?token=secret",
    "https://example.com/plugin#fragment",
  ].map(
    (repository) =>
      `colmenis://plugin-install?repository=${encodeURIComponent(repository)}`,
  ),
])("rejects invalid or ambiguous plugin import links: %s", (href) => {
  expect(parseColmenisLink(href)).toBeNull();
  expect(deepLinkStep(href, clientForPluginLink)).toEqual({
    fail: "invalid-target",
  });
});
it("opens Settings links, an agent type's setup included, without a community", () => {
  const link =
    "colmenis://settings?section=agents&provider=colmenis.claude-code%2Fclaude-code";
  const target = {
    version: 1,
    kind: "settings",
    section: "agents",
    provider: "colmenis.claude-code/claude-code",
  };
  expect(colmenisLinkKind(link)).toBe("colmenis");
  expect(colmenisLinkTarget(link, scope)).toEqual(target);
  expect(deepLinkStep(link, { selected: null })).toEqual({ open: target });
  expect(colmenisLinkTarget("colmenis://settings", scope)).toEqual({
    version: 1,
    kind: "settings",
  });
  expect(
    colmenisLinkTarget("colmenis://settings/?section=plugins", scope),
  ).toEqual({
    version: 1,
    kind: "settings",
    section: "plugins",
  });
});
it.each([
  "colmenis://settings?provider=colmenis.claude-code%2Fclaude-code",
  "colmenis://settings?section=agents&section=plugins",
  "colmenis://settings?section=Agents!",
  "colmenis://settings/other?section=agents",
])("rejects invalid or ambiguous Settings links: %s", (href) => {
  expect(parseColmenisLink(href)).toBeNull();
});
const artifactUrl = "https://artifacts.example.com/plugins/a.json";
const artifactHash = "ab".repeat(32);
const artifactLink = `colmenis://plugin-install?id=example.plugin&url=${encodeURIComponent(artifactUrl)}&sha256=${artifactHash.toUpperCase()}`;
it("opens plugin artifact links pinned by SHA-256 in Settings", () => {
  const target = {
    version: 1,
    kind: "settings",
    section: "plugins",
    pluginImport: {
      id: "example.plugin",
      url: artifactUrl,
      sha256: artifactHash,
    },
  };
  expect(colmenisLinkTarget(artifactLink, scope)).toEqual(target);
  expect(deepLinkStep(artifactLink, { selected: null })).toEqual({
    open: target,
  });
});
it.each([
  artifactLink.replace(/&sha256=[^&]+/, ""),
  artifactLink.replace(/id=[^&]+&/, ""),
  artifactLink.replace("sha256=", "sha256=00"),
  artifactLink.replace("https%3A", "http%3A"),
  `${artifactLink}&ref=main`,
  `${artifactLink}&url=${encodeURIComponent(artifactUrl)}`,
  `${pluginLink}&sha256=${artifactHash}`,
  `colmenis://plugin-install?id=example.plugin&sha256=${artifactHash}&url=${encodeURIComponent(`${artifactUrl}?token=secret`)}`,
])("rejects invalid or ambiguous plugin artifact links: %s", (href) => {
  expect(parseColmenisLink(href)).toBeNull();
});
const commit = "0123456789abcdef0123456789abcdef01234567";
it("carries an optional plugin folder and pinned commit in plugin links", () => {
  const pinned = `${pluginLink}&path=plugins%2Fone&commit=${commit.toUpperCase()}`;
  const target = {
    version: 1,
    kind: "settings",
    section: "plugins",
    pluginImport: {
      repository: pluginRepository,
      reference: "release/stable",
      path: "plugins/one",
      commit,
    },
  };
  expect(colmenisLinkTarget(pinned, scope)).toEqual(target);
  expect(deepLinkStep(pinned, { selected: null })).toEqual({ open: target });
  expect(colmenisLinkTarget(`${pluginLink}&path=`, scope)).toMatchObject({
    pluginImport: { path: "." },
  });
  expect(colmenisLinkTarget(`${pluginLink}&path=.`, scope)).toMatchObject({
    pluginImport: { path: "." },
  });
});
it.each([
  "path=a&path=b",
  `commit=${"a".repeat(40)}&commit=${"b".repeat(40)}`,
  "path=%2Fetc",
  "path=..%2Fx",
  "path=a%2F..%2Fb",
  "path=a%5Cb",
  "path=a%00b",
  "commit=",
  "commit=abc123",
  `commit=${"a".repeat(41)}`,
  `commit=${"g".repeat(40)}`,
])("rejects a plugin link with %s", (query) => {
  const href = `${pluginLink}&${query}`;
  expect(parseColmenisLink(href)).toBeNull();
  expect(deepLinkStep(href, clientForPluginLink)).toEqual({
    fail: "invalid-target",
  });
});
const clientForPluginLink = {
  selected: scope.communityOrigin,
  viewer: scope.viewer,
};

it.each([
  ["git@github.com:org/repo.git", "ssh://git@github.com/org/repo.git"],
  ["github.com/org/repo", "https://github.com/org/repo"],
  ["org/repo", "https://github.com/org/repo"],
])(
  "normalizes a Settings repository address in a plugin link: %s",
  (input, repository) => {
    const href = `colmenis://plugin-install?repository=${encodeURIComponent(input)}`;
    const target = {
      version: 1,
      kind: "settings",
      section: "plugins",
      pluginImport: { repository, reference: "" },
    };
    expect(colmenisLinkTarget(href, scope)).toEqual(target);
    expect(deepLinkStep(href, { selected: null })).toEqual({ open: target });
  },
);

const plugin = "colmenis://plugin?id=com.example.catalog";
it("parses plugin page links into a plugin target bound to the receiving community", () => {
  expect(parseColmenisLink(plugin)).toEqual({
    format: "plugin",
    pluginId: "com.example.catalog",
  });
  expect(colmenisLinkKind(plugin)).toBe("colmenis");
  expect(colmenisLinkTarget(plugin, scope)).toEqual({
    version: 1,
    kind: "plugin",
    pluginId: "com.example.catalog",
    scope,
  });
  const full = `${plugin}&page=detail&route.slug=hello%20world&route.tab=notes`;
  expect(parseColmenisLink(full)).toEqual({
    format: "plugin",
    pluginId: "com.example.catalog",
    pageId: "detail",
    params: { slug: "hello world", tab: "notes" },
  });
  expect(colmenisLinkTarget(full, scope)).toEqual({
    version: 1,
    kind: "plugin",
    pluginId: "com.example.catalog",
    pageId: "detail",
    params: { slug: "hello world", tab: "notes" },
    scope,
  });
});
it("treats a plugin link that only overflows once scoped as unopenable", () => {
  const params = (last: number) =>
    [...Array(7)].map((_, i) => `&route.p${i}=${"a".repeat(1024)}`).join("") +
    `&route.last=${"a".repeat(last)}`;
  let last = 1024;
  while (!colmenisLinkTarget(plugin + params(last), scope)) last -= 1;
  const link = plugin + params(last);
  expect(colmenisLinkTarget(link, scope)).not.toBeNull();
  const wide = {
    ...scope,
    communityOrigin: `https://${"c".repeat(200)}.example`,
  };
  expect(() => colmenisLinkTarget(link, wide)).not.toThrow();
  expect(colmenisLinkTarget(link, wide)).toBeNull();
});

it("ignores unknown plugin link parameters and accepts the Windows root slash", () => {
  const expected = { format: "plugin", pluginId: "com.example.catalog" };
  expect(parseColmenisLink(`${plugin}&foo=1&foo=2&route=x`)).toEqual(expected);
  expect(parseColmenisLink(plugin.replace("plugin?", "plugin/?"))).toEqual(
    expected,
  );
  expect(parseColmenisLink(plugin.replace("colmenis:", "COLMENIS:"))).toEqual(
    expected,
  );
});
it.each([
  "colmenis://plugin",
  "colmenis://plugin?page=detail",
  "colmenis://plugin?id=",
  `${plugin}&id=other`,
  `${plugin}&page=`,
  `${plugin}&page=a&page=b`,
  `${plugin}&route.slug=a&route.slug=b`,
  `${plugin}&route.=a`,
  `${plugin}&route.bad%20key=a`,
  `${plugin}&route.slug=${"x".repeat(1025)}`,
  `${plugin}&${Array.from({ length: 17 }, (_, i) => `route.k${i}=v`).join("&")}`,
  "colmenis://plugin?id=Com.Example",
  "colmenis://plugin?id=.hidden",
  "colmenis://plugin?id=has%20space",
  "colmenis://plugin?id=a/b",
  `colmenis://plugin?id=${"a".repeat(129)}`,
  `${plugin}&page=Detail`,
  `${plugin}#fragment`,
  `${plugin}&route.__proto__=x`,
  "colmenis://plugin:443?id=com.example.catalog",
  "colmenis://user@plugin?id=com.example.catalog",
  "colmenis://plugin/extra?id=com.example.catalog",
  "colmenis://plugin//?id=com.example.catalog",
  "colmenis://plugin/./?id=com.example.catalog",
  "colmenis://plugins?id=com.example.catalog",
])("rejects a malformed plugin link: %s", (href) => {
  expect(parseColmenisLink(href), href).toBeNull();
  expect(colmenisLinkTarget(href, scope)).toBeNull();
});
it("opens a New message link as a draft to that person in the receiving community", () => {
  const person = "a".repeat(64);
  const href = newMessageLink(person);
  expect(colmenisLinkKind(href)).toBe("colmenis");
  expect(colmenisLinkTarget(href, scope)).toEqual(
    newMessageTarget(scope, person, expect.any(Number)),
  );
  for (const invalid of [
    "colmenis://dm/new",
    "colmenis://dm/new?to=",
    "colmenis://dm/new?to=not-a-key",
    `colmenis://dm/new?to=${person.toUpperCase()}`,
    `colmenis://dm/new?to=${person}&to=${person}`,
    `colmenis://dm/edit?to=${person}`,
    `colmenis://dm/new/extra?to=${person}`,
    `colmenis://dm/new?to=${person}#x`,
  ])
    expect(parseColmenisLink(invalid), invalid).toBeNull();
});
it("opens an agent card's link as Create agent on the Agents page in the receiving community", () => {
  const href = "colmenis://agent/new?card=tinker&utm=qr";
  expect(colmenisLinkKind(href)).toBe("colmenis");
  const target = {
    version: 1,
    kind: "page",
    pluginId: "colmenis.agents",
    pageId: "agents",
    scope,
    route: { version: 1, params: { card: "tinker" } },
  };
  expect(colmenisLinkTarget(href, scope)).toEqual(target);
  expect(
    deepLinkStep(href, {
      viewer: scope.viewer,
      selected: scope.communityOrigin,
    }),
  ).toEqual({ open: target });
  expect(deepLinkStep(href, { selected: null })).toEqual({
    fail: "unavailable",
  });
  expect(parseColmenisLink("colmenis://agent/new?card=av_Abc-123")).toEqual({
    format: "agent-card",
    card: "av_Abc-123",
  });
  for (const invalid of [
    "colmenis://agent/new",
    "colmenis://agent/new?card=",
    "colmenis://agent/new?card=a&card=b",
    "colmenis://agent/new?card=..",
    "colmenis://agent/new?card=a%2Fb",
    "colmenis://agent/new?card=a.b",
    `colmenis://agent/new?card=${"a".repeat(65)}`,
    "colmenis://agent/edit?card=tinker",
    "colmenis://agent/new/extra?card=tinker",
    "colmenis://agent/new?card=tinker#x",
  ])
    expect(parseColmenisLink(invalid), invalid).toBeNull();
});

it("parses links written with the scheme used before the Colmenis rename", () => {
  const legacy = example.replace("colmenis:", "buzz:");
  expect(isColmenisLink(legacy)).toBe(true);
  expect(isColmenisLink("BUZZ://channel/general")).toBe(true);
  expect(colmenisLinkKind(legacy)).toBe("message");
  expect(colmenisLinkTarget(legacy, scope)).toEqual(
    colmenisLinkTarget(example, scope),
  );
  expect(
    deepLinkStep("buzz://channel/general", {
      viewer: scope.viewer,
      selected: scope.communityOrigin,
    } as never),
  ).toEqual(
    deepLinkStep("colmenis://channel/general", {
      viewer: scope.viewer,
      selected: scope.communityOrigin,
    } as never),
  );
  expect(isColmenisLink("buzzx://channel/general")).toBe(false);
});
