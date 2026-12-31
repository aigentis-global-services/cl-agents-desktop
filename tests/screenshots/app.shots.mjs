// The whole app over the browser journeys' modeled relay, with sample data.
import { finalizeEvent, generateSecretKey, getPublicKey } from "nostr-tools";
import { test as base } from "../browser/fixture.mjs";
import { L, camera, english, prefix, starts, useLanguage } from "./capture.mjs";

const keys = Object.fromEntries(
  ["ana", "carlos", "lucia", "diego"].map((name) => [
    name,
    generateSecretKey(),
  ]),
);
const people = {
  ana: "Ana Torres",
  carlos: "Carlos Méndez",
  lucia: "Lucía Ramírez",
  diego: "Diego Herrera",
};
const pubkey = (name) => getPublicKey(keys[name]);

const test = base;
// Sample data only: no real people, customers or keys.
test.use({
  productionBroker: true,
  developmentReact: false,
  diagnostics: false,
  viewerName: "Mariana López",
  savedCommunities: ["primary", "secondary"],
  channelNames: {
    alpha: "general",
    beta: "ventas",
    cedar: "soporte",
    maple: "marketing",
    willow: "anuncios",
  },
  sortingSidebar: true,
  historyCounts: { alpha: 1, beta: 1 },
  dmMembers: {
    "dm-ana": [pubkey("ana")],
    "dm-equipo": [pubkey("carlos"), pubkey("lucia")],
  },
  soloAgentNames: ["Nizz", "Cotizador"],
  enabledPlugins: ["colmenis.reminders", "colmenis.workflows"],
});

/** Replaces the generated corpus with a conversation a person would read. */
async function seed(app, page) {
  const start = Math.floor(Date.now() / 1000) - 3 * 3600;
  for (const [name, key] of Object.entries(keys))
    app.serveProfile(key, { name: people[name], display_name: people[name] });
  const viewerKeys = (template) => app.sign(template);
  const event = (channel, who, content, minutes, tags = []) => {
    const template = {
      kind: 9,
      created_at: start + minutes * 60,
      tags: [["h", channel], ...tags],
      content,
    };
    return who === "me"
      ? viewerKeys(template)
      : finalizeEvent(template, keys[who]);
  };
  const fill = (channel, rows) => {
    const history = app.histories.get(`primary/${channel}`);
    history.splice(0, history.length, ...rows);
  };
  const root = event(
    "alpha",
    "ana",
    "Buenos días. Hoy cerramos la propuesta para el cliente de logística. ¿Alguien puede revisar los precios?",
    0,
  );
  const reply = (who, content, minutes) =>
    event("alpha", who, content, minutes, [["e", root.id, "", "reply"]]);
  app.seedThread("alpha", root, [
    reply("carlos", "Yo los reviso antes del mediodía.", 4),
    reply("me", "Gracias. Nizz puede preparar el comparativo.", 7),
    reply("lucia", "Agrego las condiciones de pago al documento.", 12),
  ]);
  fill("alpha", [
    root,
    event(
      "alpha",
      "carlos",
      "Quedó la agenda de la semana:\n\n- Lunes: demo con el equipo de compras\n- Miércoles: revisión de inventario\n- Viernes: cierre de mes",
      25,
    ),
    event(
      "alpha",
      "me",
      "Perfecto. Las notas de la demo van en **#ventas**.",
      31,
    ),
    event(
      "alpha",
      "lucia",
      "> Las notas de la demo van en #ventas\n\nYa subí el borrador: https://example.com/propuesta",
      48,
    ),
    event(
      "alpha",
      "diego",
      "¿Podemos mover la revisión de inventario a las 16:00?",
      70,
    ),
    event("alpha", "me", "Sí, sin problema.", 72),
  ]);
  fill("beta", [
    event("beta", "lucia", "El cliente confirmó la reunión del jueves.", 10),
    event("beta", "me", "Excelente. Preparo la cotización hoy.", 14),
    event(
      "beta",
      "carlos",
      "Resumen del pipeline: 4 oportunidades abiertas, 2 en negociación y 1 por cerrar.",
      40,
    ),
  ]);
  fill("cedar", [
    event("cedar", "diego", "Ticket 128 resuelto y confirmado.", 90),
  ]);
  fill("maple", [
    event("maple", "ana", "La campaña de enero queda para revisión.", 95),
  ]);
  fill("willow", []);
  fill("dm-ana", [
    event("dm-ana", "ana", "¿Tienes cinco minutos para ver el contrato?", 100),
    event("dm-ana", "me", "Claro, lo vemos a las 12.", 102),
  ]);
  fill("dm-equipo", [
    event("dm-equipo", "carlos", "Comparto los avances aquí.", 104),
    event("dm-equipo", "lucia", "Recibido, gracias.", 106),
  ]);
  for (const channel of ["alpha", "beta"])
    app.serveMembers(
      channel,
      Object.keys(keys)
        .map(pubkey)
        .concat(app.soloAgents.map((a) => a.pubkey)),
    );
  // Registered after the fixture's own seeding, so it runs after it.
  await page.addInitScript((viewer) => {
    const key = `colmenis-client.v1:${viewer}`;
    const saved = JSON.parse(localStorage.getItem(key) ?? "null");
    if (!saved) return;
    const names = { primary: "Comercial", secondary: "Operaciones" };
    saved.profile = { ...saved.profile, name: "Mariana López" };
    saved.memberships = saved.memberships.map((m) => ({
      ...m,
      name: names[m.id] ?? m.name,
    }));
    localStorage.setItem(key, JSON.stringify(saved));
  }, app.viewer);
}

const helpers = (page, app) => {
  const sidebar = page.getByRole("complementary", { name: L("Sidebar") });
  const row = (name) => sidebar.getByRole("button", { name }).first();
  /** A fresh load on the chat page: no open dialog, sidebar in view. */
  const home = async () => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(app.origin);
    const messages = L("Messages");
    await page
      .getByRole("tab", { name: messages })
      .or(page.getByRole("button", { name: messages }))
      .first()
      .click();
    await sidebar.waitFor();
  };
  /** A page of the app's left rail. */
  const rail = async (name) => {
    await home();
    await page
      .getByRole("tab", { name: starts(name) })
      .or(page.getByRole("button", { name: starts(name) }))
      .first()
      .click();
  };
  const channel = async (name) => {
    await row(new RegExp(`^#?${name}(?![\\p{L}-])`, "u")).click();
  };
  const dismiss = async () => {
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
  };
  const goTo = async (name) => {
    await page
      .getByRole("button", { name: L("Search Colmenis") })
      .first()
      .click();
    const dialog = page.getByRole("dialog", { name: L("Search Colmenis") });
    await dialog.getByRole("combobox").fill(name);
    await dialog
      .getByRole("option", { name: L(name) })
      .or(dialog.getByRole("row", { name: L(name) }))
      .first()
      .click();
    await dialog.waitFor({ state: "hidden" });
  };
  const newMenu = async () => {
    const button = page
      .getByRole("button", { name: prefix("shell.new.options") })
      .first();
    await button.focus();
    await button.press("Enter");
  };
  const openSettings = async () => {
    await page.getByRole("button", { name: L("Your profile") }).click();
    await page.getByRole("menuitem", { name: L("Settings") }).click();
  };
  return { channel, row, home, rail, dismiss, goTo, newMenu, openSettings };
};

const start = async (page, context, app, language) => {
  await useLanguage(context, language);
  await seed(app, page);
  await page.goto(app.origin);
  await page
    .getByRole("button", { name: prefix("onboarding.picker.switcher") })
    .waitFor({ timeout: 60_000 });
};

for (const language of ["es", "en"]) {
  const all = language === "es";
  test(`app screens in ${language}`, async ({ page, context, app }) => {
    const { shot, section } = camera(page, { language });
    const h = helpers(page, app);
    await start(page, context, app, language);
    const view = (id, area, route, options) =>
      shot({ id, area, route }, options);

    await section("channel", "chat", async () => {
      await h.channel("general");
      await view("channel-general", "chat", "/channels/general");
      await h.channel("ventas");
      await view("channel-ventas", "chat", "/channels/ventas");
    });
    await section("thread", "chat", async () => {
      await h.channel("general");
      await page
        .getByRole("button", { name: starts("View thread") })
        .first()
        .click();
      await view("thread-panel", "chat", "/channels/general/thread");
      await h.dismiss();
    });
    await section("search", "search", async () => {
      const open = async () => {
        await page
          .getByRole("button", { name: L("Search Colmenis") })
          .first()
          .click();
        await page.getByRole("dialog").waitFor();
      };
      await view("search-empty", "search", "dialog:search", {
        open,
        close: h.dismiss,
      });
      await view("search-results", "search", "dialog:search?q=propuesta", {
        open: async () => {
          await open();
          await page
            .getByRole("dialog")
            .getByRole("combobox")
            .fill("propuesta");
          await page
            .getByRole("dialog")
            .getByText(/propuesta/i)
            .nth(1)
            .waitFor();
        },
        close: h.dismiss,
      });
    });
    await section("agents", "agents", async () => {
      await h.goTo("Agents");
      await view("agents-list", "agents", "/agents");
    });
    await section("settings", "settings", async () => {
      await h.openSettings();
      const dialog = page.getByRole("dialog", { name: L("Settings") });
      const nav = dialog.getByRole("navigation", {
        name: L("Settings sections"),
      });
      await nav.getByRole("button").first().waitFor();
      const count = await nav.getByRole("button").count();
      for (let index = 0; index < count; index++) {
        const button = nav.getByRole("button").nth(index);
        const label = (await button.innerText()).trim();
        const slug = english(label, "settings.sections.")
          .normalize("NFD")
          .replace(/\p{M}/gu, "")
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-");
        if (!all && !/^(profile|appearance)$/.test(slug)) continue;
        await section(`settings-${slug}`, "settings", async () => {
          await button.click();
          await view(`settings-${slug}`, "settings", `/settings/${slug}`);
        });
      }
      await h.dismiss();
    });
    if (!all) return;

    await section("dms", "direct-messages", async () => {
      await h.home();
      await h.row(/Ana Torres/).click();
      await view("dm-one-to-one", "direct-messages", "/dm/ana");
      await h.row(/Carlos|Lucía/).click();
      await view("dm-group", "direct-messages", "/dm/group");
    });
    await section("empty-channel", "states", async () => {
      await h.home();
      await h.channel("anuncios");
      await view("channel-empty", "states", "/channels/anuncios");
    });
    await section("composer", "chat", async () => {
      await h.home();
      await h.channel("general");
      const composer = page.getByRole("textbox", { name: /#general/ }).first();
      await view("composer-mentions", "chat", "/channels/general@", {
        open: async () => {
          await composer.fill("");
          await composer.pressSequentially("@");
          await page
            .getByRole("listbox")
            .or(page.getByRole("dialog"))
            .first()
            .waitFor();
        },
        close: async () => {
          await h.dismiss();
          await composer.fill("");
        },
      });
      const row = page.locator("[data-message-id]").last();
      await view("message-actions", "chat", "/channels/general#actions", {
        open: () => row.hover(),
      });
      await view("message-context-menu", "chat", "/channels/general#menu", {
        open: async () => {
          await row.click({ button: "right" });
          await page.getByRole("menu").waitFor();
        },
        close: h.dismiss,
      });
    });
    await section("channel-menus", "channels", async () => {
      await h.home();
      await h.channel("general");
      const menu = async () => {
        await page
          .getByRole("button", { name: L("Channel actions") })
          .first()
          .click();
        await page.getByRole("menu").waitFor();
      };
      await view("channel-header-menu", "channels", "menu:channel", {
        open: menu,
        close: h.dismiss,
      });
      await view("channel-details", "channels", "panel:channel-details", {
        open: async () => {
          await menu();
          await page
            .getByRole("menuitem", { name: L("View channel details") })
            .click();
        },
        close: h.dismiss,
      });
      await view("channel-members", "channels", "dialog:members", {
        open: async () => {
          await page
            .getByRole("button", { name: starts("Members") })
            .first()
            .click();
          await page.getByRole("dialog").first().waitFor();
        },
        close: h.dismiss,
      });
    });
    await section("new", "channels", async () => {
      await h.home();
      await view("new-menu", "channels", "menu:new", {
        open: async () => {
          await h.newMenu();
          await page.getByRole("menu").waitFor();
        },
        close: h.dismiss,
      });
      for (const [id, item] of [
        ["create-channel", "New channel"],
        ["new-dm", "New DM"],
        ["new-chat", "New chat"],
      ])
        await view(id, "channels", `dialog:${id}`, {
          open: async () => {
            await h.newMenu();
            await page.getByRole("menuitem", { name: starts(item) }).click();
          },
          close: h.dismiss,
        });
    });
    await section("community", "community", async () => {
      await h.home();
      const open = async () => {
        await page
          .getByRole("button", { name: prefix("onboarding.picker.switcher") })
          .click();
        await page.getByRole("dialog").waitFor();
      };
      await view("community-switcher", "community", "dialog:switcher", {
        open,
        close: h.dismiss,
      });
      await view("community-join", "community", "dialog:join", {
        open: async () => {
          await open();
          await page
            .getByRole("button", { name: L("Join a community") })
            .first()
            .click();
        },
        close: h.dismiss,
      });
    });
    await section("profile-menu", "account", async () => {
      await h.home();
      await view("profile-menu", "account", "menu:profile", {
        open: async () => {
          await page.getByRole("button", { name: L("Your profile") }).click();
          await page.getByRole("menuitem").first().waitFor();
        },
        close: h.dismiss,
      });
    });
    for (const [id, name] of [
      ["activity", "Activity"],
      ["workflows", "Workflows"],
      ["reminders", "Reminders"],
    ])
      await section(id, "pages", async () => {
        await h.rail(name);
        await view(id, "pages", `/${id}`);
      });
  });
}

test.describe("inline threads", () => {
  test.use({ threadPlacement: "inline" });
  test("inline thread", async ({ page, context, app }) => {
    const { shot, section } = camera(page, { language: "es" });
    await start(page, context, app, "es");
    await section("thread-inline", "chat", async () => {
      await helpers(page, app).channel("general");
      await page
        .getByRole("button", { name: starts("View thread") })
        .first()
        .click();
      await shot({
        id: "thread-inline",
        area: "chat",
        route: "/channels/general/thread-inline",
      });
    });
  });
});

test("loading and offline states", async ({ page, context, app }) => {
  const { shot, section } = camera(page, { language: "es" });
  let held = true;
  await page.route("**/api/relay/*/query", async (route) => {
    if (!held) return route.continue();
  });
  await useLanguage(context, "es");
  await seed(app, page);
  await page.goto(app.origin);
  await section("loading", "states", async () => {
    await page.locator("aside").first().waitFor();
    await shot({ id: "app-loading", area: "states", route: "/loading" });
  });
  held = false;
});

test("no community yet", async ({ page, context, app }) => {
  const { shot, section } = camera(page, { language: "es" });
  await useLanguage(context, "es");
  await context.addInitScript((viewer) => {
    localStorage.setItem(
      `colmenis-client.v1:${viewer}`,
      JSON.stringify({
        profile: { name: "Mariana López", picture: "" },
        memberships: [],
      }),
    );
  }, app.viewer);
  // The fixture seeds two communities first; this runs after it and wins.
  await page.goto(app.origin);
  await section("landing", "onboarding", async () => {
    await page.getByRole("textbox").first().waitFor({ timeout: 30_000 });
    await shot({
      id: "community-landing",
      area: "onboarding",
      route: "/welcome",
    });
  });
});
