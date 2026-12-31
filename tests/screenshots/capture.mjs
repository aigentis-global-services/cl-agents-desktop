import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
export const output = join(root, "ui-screenshots");
export const SIZES = [
  { width: 1440, height: 900 },
  { width: 1024, height: 768 },
];
export const THEMES = ["light", "dark"];

const catalog = (language) =>
  JSON.parse(
    readFileSync(join(root, `src/i18n/messages/${language}.json`), "utf8"),
  );
const en = catalog("en");
const es = catalog("es");
const quote = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Every spelling of an English label: itself and its Spanish translations. */
export const spellings = (label) => [
  ...new Set([
    label,
    ...Object.keys(en)
      .filter((id) => en[id] === label && es[id])
      .map((id) => es[id]),
  ]),
];
/** The English text of a label shown in either language, for stable ids. */
export const english = (label, namespace) =>
  en[
    Object.keys(es).find((id) => id.startsWith(namespace) && es[id] === label)
  ] ?? label;
/** An accessible name in either language, whole. */
export const L = (label) =>
  new RegExp(`^(?:${spellings(label).map(quote).join("|")})$`);
/** The same, as the start of a name that continues with data. */
export const starts = (label) =>
  new RegExp(`^(?:${spellings(label).map(quote).join("|")})`);
/** The text before the first placeholder of a catalog message, either way. */
export const prefix = (id) =>
  new RegExp(
    `^(?:${[en[id], es[id]]
      .filter(Boolean)
      .map((value) => quote(value.split("{")[0]))
      .join("|")})`,
  );

const record = (file, value) => {
  mkdirSync(output, { recursive: true });
  appendFileSync(join(output, file), `${JSON.stringify(value)}\n`);
};

const settle = (page) =>
  page
    .evaluate(async () => {
      await document.fonts.ready;
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      );
      const running = document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {}));
      await Promise.race([
        Promise.all(running),
        new Promise((done) =>
          AbortSignal.timeout(2000).addEventListener("abort", done),
        ),
      ]);
    })
    .catch(() => {});

/**
 * One screen in every size and theme.
 *
 * `open` brings the screen up and runs again after each resize, `close` undoes
 * it. `manualTheme` is for fixture pages with no appearance service.
 */
export function camera(page, { language, manualTheme = false }) {
  const missing = (id, area, reason) =>
    record("missing.jsonl", {
      id,
      area,
      language,
      reason: String(reason).split("\n").slice(0, 3).join(" "),
    });
  const theme = async (name) => {
    await page.emulateMedia({ colorScheme: name, reducedMotion: "reduce" });
    if (manualTheme)
      await page.evaluate((name) => {
        document.documentElement.classList.toggle("dark", name === "dark");
        document.documentElement.dataset.colorMode = name;
      }, name);
  };
  const shot = async (
    { id, area, route },
    { open, close, fullPage = false, sizes = SIZES } = {},
  ) => {
    try {
      for (const size of sizes) {
        await page.setViewportSize(size);
        await open?.();
        for (const name of THEMES) {
          await theme(name);
          await settle(page);
          const dimensions = `${size.width}x${size.height}`;
          const file = `${area}/${id}.${language}.${name}.${dimensions}.png`;
          mkdirSync(dirname(join(output, file)), { recursive: true });
          await page.screenshot({
            path: join(output, file),
            animations: "disabled",
            fullPage,
          });
          record("shots.jsonl", {
            id,
            area,
            route,
            theme: name,
            size: dimensions,
            language,
            file,
          });
        }
        await close?.();
      }
      return true;
    } catch (error) {
      missing(id, area, error.message);
      // What was on screen, to fix the step from.
      const file = `_failures/${area}-${id}.${language}.png`;
      mkdirSync(join(output, "_failures"), { recursive: true });
      await page.screenshot({ path: join(output, file) }).catch(() => {});
      await page.keyboard.press("Escape").catch(() => {});
      await page.keyboard.press("Escape").catch(() => {});
      return false;
    }
  };
  /** A block of steps whose failure must not stop the rest. */
  const section = async (id, area, body) => {
    try {
      await body();
    } catch (error) {
      missing(id, area, error.message);
    }
  };
  return { shot, section, theme };
}

/** Sets the UI language before the app reads it. */
export const useLanguage = (target, language) =>
  target.addInitScript((language) => {
    localStorage.setItem("colmenis-locale.v1", language);
  }, language);
