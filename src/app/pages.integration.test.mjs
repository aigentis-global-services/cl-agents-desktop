import assert from "node:assert/strict";
import { test, vi } from "vitest";
import { setImmediate as settle } from "node:timers/promises";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

test("the app runtime exposes ready bundled pages and removes them on disable", async () => {
  const vite = await createServer({
    configFile: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, ws: false },
  });
  const originalStorage = Object.getOwnPropertyDescriptor(
    globalThis,
    "localStorage",
  );
  const values = new Map([
    [
      "colmenisodz.plugins.v1",
      JSON.stringify({
        version: 3,
        enabled: {
          "colmenis.emoji": false,
          "colmenis.mentions": false,
          "colmenis.reminders": false,
          "colmenis.workflows": false,
          "colmenis.relay-notes": true,
        },
      }),
    ],
  ]);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  });
  let services;
  try {
    const { createServices } = await vite.ssrLoadModule("/src/app/services.ts");
    services = createServices();
    assert.deepEqual(services.pages.snapshot(), []);
    await vi.waitFor(() =>
      assert.equal(
        services.accountActions.snapshot()[0]?.key,
        "colmenis.feedback/send",
      ),
    );
    const firstFeedback = services.accountActions.snapshot()[0];
    await services.plugins.change("disable", "colmenis.feedback");
    assert.deepEqual(services.accountActions.snapshot(), []);
    await services.plugins.change("enable", "colmenis.feedback");
    await vi.waitFor(() =>
      assert.equal(
        services.accountActions.snapshot()[0]?.key,
        "colmenis.feedback/send",
      ),
    );
    assert.notEqual(services.accountActions.snapshot()[0], firstFeedback);
    await settle();
    const docsId = "colmenis.docs";
    const docsPage = () =>
      services.pages.snapshot().find((page) => page.pluginId === docsId);
    const docsPanel = () =>
      services.panels.snapshot().find((panel) => panel.pluginId === docsId);
    const docsTools = () =>
      services.agents.tools().filter(({ name }) => name.startsWith("doc_"));
    assert.equal(docsPage(), undefined);
    assert.equal(docsPanel(), undefined);
    assert.deepEqual(docsTools(), []);
    await services.plugins.change("enable", docsId);
    await vi.waitFor(() => assert.ok(docsPage()));
    const documents = docsPage();
    assert.equal(documents.title, "Docs");
    assert.equal(documents.placement, "dock");
    assert.match(
      renderToStaticMarkup(createElement(documents.component)),
      /Connect to your community to open docs/,
    );
    assert.equal(docsPanel()?.key, "colmenis.docs/doc");
    assert.equal(docsPanel()?.addressable, true);
    assert.ok(docsTools().some(({ name }) => name === "doc_get"));
    await services.plugins.change("disable", docsId);
    assert.equal(docsPage(), undefined);
    assert.equal(docsPanel(), undefined);
    assert.deepEqual(docsTools(), []);
    const { bundledPlugins } = await vite.ssrLoadModule(
      "/src/bundled/index.ts",
    );
    const { pluginCategoryDefinitions } = await vite.ssrLoadModule(
      "/src/app/plugin-categories.ts",
    );
    // A previously enabled reader is retired; its built-in agent tools survive.
    assert.equal(
      services.plugins
        .snapshot()
        .configuration.catalog.plugins.some(
          (plugin) => plugin.manifest.id === "colmenis.relay-notes",
        ),
      false,
    );
    assert.equal(
      services.pages
        .snapshot()
        .some((page) => page.pluginId === "colmenis.relay-notes"),
      false,
    );
    const { sessionTools } = await vite.ssrLoadModule(
      "/src/colmenis-mcp/session-tools.ts",
    );
    const toolNames = sessionTools(services.agents.tools()).map(
      (tool) => tool.name,
    );
    for (const name of ["notes_get", "notes_set", "notes_rm"])
      assert.ok(toolNames.includes(name), name);
    const categories = new Set(pluginCategoryDefinitions.map(({ id }) => id));
    // Withdrawn: prompts would leave for computers and relays of others.
    assert.equal(
      bundledPlugins.some(({ manifest }) =>
        manifest.id.endsWith(".mesh-compute"),
      ),
      false,
    );
    for (const plugin of bundledPlugins) {
      assert.ok(
        plugin.manifest.description?.trim(),
        `${plugin.manifest.id}: description`,
      );
      assert.ok(
        categories.has(plugin.manifest.discovery?.category),
        `${plugin.manifest.id}: category`,
      );
      assert.equal(
        typeof plugin.enabledByDefault,
        "boolean",
        plugin.manifest.id,
      );
      assert.equal(
        plugin.enabledByDefault,
        ![
          "colmenis.docs",
          "colmenis.pi",
          "colmenis.usage",
          "colmenis.reminders",
          "colmenis.workflows",
          "colmenis.focus",
          "colmenis.finder",
          "colmenis.charts",
          "colmenis.drafts-and-sent",
          "colmenis.changesets",
          "colmenis.performance-diagnostics",
        ].includes(plugin.manifest.id),
        plugin.manifest.id,
      );
    }
    for (const id of [
      "colmenis.reminders",
      "colmenis.workflows",
      "colmenis.drafts-and-sent",
    ]) {
      assert.equal(
        services.pages.snapshot().some((page) => page.pluginId === id),
        false,
      );
    }
    const { respondExternal } = await vite.ssrLoadModule(
      "/src/colmenis-mcp/external.ts",
    );
    const performancePlugin = "colmenis.performance-diagnostics";
    const snapshot = "performance_snapshot";
    const hasSnapshot = () =>
      services.agents.tools().some(({ name }) => name === snapshot);
    const callSnapshot = (scopes) =>
      respondExternal(
        {},
        {
          id: 1,
          method: "tools/call",
          params: { name: snapshot, arguments: { duration_ms: 999 } },
        },
        () => {},
        scopes,
        services.agents.tools,
      );

    assert.equal(hasSnapshot(), false);
    assert.match(
      (await callSnapshot(["agent"])).result.content[0].text,
      /no tool performance_snapshot/i,
    );
    await services.plugins.change("enable", performancePlugin);
    await vi.waitFor(() => assert.equal(hasSnapshot(), true));
    const denied = await callSnapshot(["read"]);
    assert.equal(
      denied.result._meta["colmenis/error"].code,
      "authorization_required",
    );
    assert.match(
      (await callSnapshot(["agent"])).result.content[0].text,
      /duration_ms must be an integer from 1000 to 10000/,
    );
    await services.plugins.change("disable", performancePlugin);
    assert.equal(hasSnapshot(), false);

    await services.plugins.change("enable", "colmenis.reminders");
    await vi.waitFor(() =>
      assert.ok(
        services.pages
          .snapshot()
          .some((page) => page.pluginId === "colmenis.reminders"),
      ),
    );
    await services.plugins.change("disable", "colmenis.reminders");
    assert.equal(
      services.pages
        .snapshot()
        .some((page) => page.pluginId === "colmenis.reminders"),
      false,
    );
    assert.equal(
      services.pages.snapshot().some((p) => p.pluginId === "colmenis.bestie"),
      false,
    );
    assert.equal(
      services.panels.snapshot().some((p) => p.pluginId === "colmenis.bestie"),
      false,
    );
    const messages = services.pages
      .snapshot()
      .find((page) => page.key === "colmenis.channels/channels");
    assert.equal(messages.primary, true);
    assert.equal(messages.placement, "dock");
    assert.equal(
      services.pages
        .snapshot()
        .some((p) => p.key === "colmenis.agents/attention"),
      false,
    );
    const inbox = services.pages
      .snapshot()
      .find((page) => page.pluginId === "colmenis.inbox");
    assert.equal(inbox.title, "Activity");
    assert.equal(inbox.layout, "workspace");
    assert.equal(inbox.primary, true);
    assert.match(
      renderToStaticMarkup(createElement(inbox.component)),
      /Choose a community to see your activity/,
    );
    const unread = services.relay.snapshot().session.unread;
    await services.plugins.change("disable", "colmenis.inbox");
    assert.equal(
      services.pages
        .snapshot()
        .some((page) => page.key === "colmenis.inbox/inbox"),
      false,
    );
    assert.equal(services.relay.snapshot().session.unread, unread);
    await services.plugins.change("enable", "colmenis.inbox");
    await vi.waitFor(() =>
      assert.ok(
        services.pages
          .snapshot()
          .some((page) => page.key === "colmenis.inbox/inbox"),
      ),
    );
    assert.deepEqual(
      services.settingsCards
        .snapshot()
        .map((card) => card.pluginId)
        .sort(),
      // A build without NIP-FI or the development broker has no Builderlab.
      [
        "colmenis.channels",
        "colmenis.emoji",
        "colmenis.github",
        "colmenis.pairing",
      ],
    );
    // The device-local template library remains reachable without a selected community.
    assert.equal(
      services.settingsCards
        .snapshot()
        .find((card) => card.key === "colmenis.channels/templates")?.group,
      "App",
    );
    // The GitHub plugin keeps rendering and tools while its panel declines URLs.
    const { setOpenGitHubLinksInColmenis } = await vite.ssrLoadModule(
      "/src/bundled/github/link-preference.ts",
    );
    const githubTargets = [
      "https://github.com/aigentis-global-services/cl-agents-desktop",
      "https://github.com/aigentis-global-services/cl-agents-desktop/pull/7",
      "https://github.com/aigentis-global-services/cl-agents-desktop/issues/7",
      "https://github.com/aigentis-global-services/cl-agents-desktop/commit/abcdef1",
    ];
    assert.equal(services.settingsCards.has("colmenis.github/links"), false);
    const githubSettings = services.settingsCards
      .snapshot()
      .filter((card) => card.pluginId === "colmenis.github");
    assert.equal(githubSettings.length, 1);
    assert.equal(githubSettings[0].key, "colmenis.github/authors");
    assert.equal(githubSettings[0].title, "GitHub");
    for (const target of githubTargets)
      assert.equal(
        services.panels.resolve(target)?.pluginId,
        "colmenis.github",
      );
    const githubLinks = services.conversation.links.snapshot();
    setOpenGitHubLinksInColmenis(false);
    for (const target of githubTargets)
      assert.equal(services.panels.resolve(target), undefined);
    assert.deepEqual(services.conversation.links.snapshot(), githubLinks);
    setOpenGitHubLinksInColmenis(true);
    for (const target of githubTargets)
      assert.equal(
        services.panels.resolve(target)?.pluginId,
        "colmenis.github",
      );
    // Conversation presentation is host-owned in Appearance, not a second plugin page.
    assert.equal(
      services.settingsCards.has("colmenis.channels/messages"),
      false,
    );
    const pairingCard = services.settingsCards
      .snapshot()
      .find((card) => card.key === "colmenis.pairing/mobile");
    assert.ok(pairingCard);
    // Pairing collects its own address, so it also belongs in Personal space.
    assert.equal(pairingCard.personal, true);
    await services.plugins.change("disable", "colmenis.pairing");
    assert.equal(services.settingsCards.has("colmenis.pairing/mobile"), false);
    await services.plugins.change("enable", "colmenis.pairing");
    await vi.waitFor(() =>
      assert.ok(services.settingsCards.has("colmenis.pairing/mobile")),
    );
    assert.notEqual(
      services.settingsCards
        .snapshot()
        .find((card) => card.key === "colmenis.pairing/mobile"),
      pairingCard,
    );
    assert.deepEqual(
      services.settingsCards
        .snapshot()
        .map((card) => card.pluginId)
        .sort(),
      // A build without NIP-FI or the development broker has no Builderlab.
      [
        "colmenis.channels",
        "colmenis.emoji",
        "colmenis.github",
        "colmenis.pairing",
      ],
    );

    await vi.waitFor(() =>
      assert.equal(services.conversation.tools.snapshot().length, 4),
    );
    assert.deepEqual(
      services.conversation.attachments
        .snapshot()
        .map((item) => item.pluginId)
        .sort(),
      ["colmenis.agents", "colmenis.voice-notes"],
    );
    await services.plugins.change("disable", "colmenis.voice-notes");
    assert.deepEqual(
      services.conversation.attachments.snapshot().map((item) => item.pluginId),
      ["colmenis.agents"],
    );
    assert.equal(services.conversation.inline.snapshot().length, 1);
    const linkPlugins = () =>
      services.conversation.links
        .snapshot()
        .map((link) => link.pluginId)
        .sort();
    await vi.waitFor(() =>
      assert.deepEqual(linkPlugins(), [
        "colmenis.agents",
        "colmenis.github",
        "colmenis.links",
      ]),
    );
    await services.plugins.change("disable", "colmenis.links");
    assert.deepEqual(linkPlugins(), ["colmenis.agents", "colmenis.github"]);
    await services.plugins.change("enable", "colmenis.links");
    await vi.waitFor(() =>
      assert.deepEqual(linkPlugins(), [
        "colmenis.agents",
        "colmenis.github",
        "colmenis.links",
      ]),
    );
    const tools = services.conversation.tools.snapshot();
    const inline = services.conversation.inline.snapshot();
    assert.deepEqual(tools.map((tool) => tool.pluginId).sort(), [
      "colmenis.emoji",
      "colmenis.mentions",
      "colmenis.repos",
    ]);
    for (const id of ["colmenis.emoji", "colmenis.mentions"]) {
      assert.equal(await services.plugins.change("disable", id), false);
      assert.equal(services.conversation.tools.snapshot(), tools);
      assert.equal(services.conversation.inline.snapshot(), inline);
      assert.equal(
        services.settingsCards.has("colmenis.emoji/custom-emoji"),
        true,
      );
    }

    const { npubEncode } = await import("nostr-tools/nip19");
    const profileTarget = `nostr:${npubEncode("ab".repeat(32))}`;
    assert.equal(
      services.panels.resolve(profileTarget)?.pluginId,
      "colmenis.profiles",
    );
    await services.plugins.change("disable", "colmenis.profiles");
    assert.equal(services.panels.resolve(profileTarget), undefined);
    await services.plugins.change("enable", "colmenis.profiles");
    await vi.waitFor(() =>
      assert.equal(
        services.panels.resolve(profileTarget)?.pluginId,
        "colmenis.profiles",
      ),
    );

    assert.ok(
      !services.panels
        .snapshot()
        .some((panel) => panel.pluginId === "colmenis.agent-activity"),
    );
    assert.equal(services.conversation.accessories.snapshot().length, 2);
    assert.deepEqual(
      services.conversation.accessories
        .snapshot()
        .map(({ id, placement }) => [id, placement]),
      [
        ["activity", "response"],
        ["typing-presentation", undefined],
      ],
    );
    assert.equal(
      services.conversation.accessories.snapshot()[0].pluginId,
      "colmenis.agent-activity",
    );
    await services.plugins.change("disable", "colmenis.agent-activity");
    assert.equal(services.conversation.accessories.snapshot().length, 0);
    await services.plugins.change("enable", "colmenis.agent-activity");
    await vi.waitFor(() =>
      assert.equal(services.conversation.accessories.snapshot().length, 2),
    );

    await services.plugins.change("enable", "colmenis.bestie");
    await vi.waitFor(() =>
      assert.ok(
        services.pages.snapshot().some((p) => p.pluginId === "colmenis.bestie"),
      ),
    );
    assert.equal(
      services.panels
        .snapshot()
        .some((panel) => panel.pluginId === "colmenis.bestie"),
      false,
    );
    const bestiePage = services.pages
      .snapshot()
      .find((page) => page.pluginId === "colmenis.bestie");
    assert.equal(bestiePage.title, "Bestie");
    assert.equal(bestiePage.layout, "workspace");
    assert.equal(bestiePage.primary, true);
    assert.match(
      renderToStaticMarkup(createElement(bestiePage.component)),
      /Choose a community to continue with your Bestie\./,
    );
    await services.plugins.change("disable", "colmenis.bestie");
    assert.equal(
      services.panels
        .snapshot()
        .some((panel) => panel.pluginId === "colmenis.bestie"),
      false,
    );
    assert.equal(
      services.pages
        .snapshot()
        .some((page) => page.pluginId === "colmenis.bestie"),
      false,
    );
    assert.equal(services.pages.snapshot().length, 4);
    await services.plugins.change("enable", "colmenis.bestie");
    // Management completion is not activation completion; Cordis still owns import/disposal barriers.
    await vi.waitFor(() =>
      assert.ok(
        services.pages
          .snapshot()
          .some((page) => page.pluginId === "colmenis.bestie"),
      ),
    );
    const secondBestie = services.pages
      .snapshot()
      .find((page) => page.pluginId === "colmenis.bestie");
    assert.notEqual(secondBestie, bestiePage);
    assert.equal(secondBestie.revision, bestiePage.revision);
    assert.equal(
      services.panels
        .snapshot()
        .some((panel) => panel.pluginId === "colmenis.bestie"),
      false,
    );
    const page = services.pages.snapshot()[0];
    assert.match(
      renderToStaticMarkup(createElement(page.component)),
      /Your channels, one conversation/,
    );
    const session = services.relay.snapshot().session;
    const nameFacts = [
      { pubkey: "a".repeat(64), name: "Alex" },
      { pubkey: "b".repeat(64), name: "Alex" },
    ];
    const named = () =>
      session.names.resolve(
        nameFacts[0].pubkey,
        "Unknown",
        nameFacts.map((row) => row.pubkey),
        nameFacts,
      );
    const qualified = named();
    assert.match(qualified, /^Alex · /);
    await services.plugins.change("disable", "colmenis.identity-naming");
    assert.equal(named(), "Unknown");
    await services.plugins.change("enable", "colmenis.identity-naming");
    await vi.waitFor(() => assert.equal(named(), qualified));
    assert.ok(session.agentLibrary);
    await services.plugins.change("enable", "colmenis.workflows");
    await vi.waitFor(() =>
      assert.ok(
        services.pages
          .snapshot()
          .some((page) => page.pluginId === "colmenis.workflows"),
      ),
    );
    const workflows = services.pages
      .snapshot()
      .find((page) => page.pluginId === "colmenis.workflows");
    assert.equal(workflows.title, "Workflows");
    assert.equal(workflows.layout, "workspace");
    assert.match(
      renderToStaticMarkup(createElement(workflows.component)),
      /Connect to a community/,
    );
    await services.plugins.change("disable", "colmenis.workflows");
    assert.equal(
      services.pages
        .snapshot()
        .some((page) => page.pluginId === "colmenis.workflows"),
      false,
    );
    assert.equal(services.relay.snapshot().session, session);
    assert.ok(session.workflows);
    await services.plugins.change("enable", "colmenis.workflows");
    await vi.waitFor(() =>
      assert.ok(
        services.pages
          .snapshot()
          .some((page) => page.pluginId === "colmenis.workflows"),
      ),
    );
    await services.plugins.change("disable", "colmenis.workflows");
    assert.equal(
      await services.plugins.change("disable", "colmenis.channels"),
      false,
    );
    const projects = services.pages
      .snapshot()
      .find((page) => page.pluginId === "colmenis.repos");
    assert.equal(services.pages.snapshot().length, 5);
    assert.equal(projects.pluginId, "colmenis.repos");
    assert.equal(projects.id, "repos");
    assert.equal(projects.title, "Repository");
    assert.equal(projects.layout, "workspace");
    assert.equal(projects.handlesNavigation, true);
    assert.equal(projects.primary, false);
    assert.equal(projects.route.version, 1);
    assert.equal(
      projects.route.validate({
        type: "repo",
        owner: "a".repeat(64),
        dtag: "repo",
      }),
      true,
    );
    assert.equal(
      projects.route.validate({
        type: "repo",
        owner: "a".repeat(64),
        dtag: "repo",
        arbitrary: true,
      }),
      false,
    );
    assert.match(
      renderToStaticMarkup(createElement(projects.component)),
      /Select a community to open a repository/,
    );
    await services.plugins.change("disable", "colmenis.repos");
    // Bestie was re-enabled above, so it registered after Inbox.
    assert.deepEqual(
      services.pages.snapshot().map((page) => page.pluginId),
      [
        "colmenis.channels",
        "colmenis.agents",
        "colmenis.inbox",
        "colmenis.bestie",
      ],
    );
    await services.plugins.change("enable", "colmenis.repos");
    await vi.waitFor(() => {
      const restored = services.pages
        .snapshot()
        .find((page) => page.pluginId === "colmenis.repos");
      assert.equal(restored?.pluginId, "colmenis.repos");
      assert.notEqual(restored, projects);
    });
  } finally {
    await services?.dispose();
    await vite.close();
    if (originalStorage)
      Object.defineProperty(globalThis, "localStorage", originalStorage);
    else delete globalThis.localStorage;
  }
  // A real Vite server, the whole service graph and every page render take
  // seconds alone, so the default budget expires under a parallel suite.
}, 30_000);
