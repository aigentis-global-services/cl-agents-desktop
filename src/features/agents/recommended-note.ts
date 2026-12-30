import { defineMessages } from "react-intl";
import { plain } from "../../i18n/descriptors";
import type { RecommendedHarness, RecommendedPick } from "./recommended";
import { t } from "./text";

// Kept out of recommended.ts: vite.config.ts loads that file through Node, which
// cannot resolve the i18n modules.

const txt = plain(
  defineMessages({
    note: {
      id: "agents.recommended.note",
      defaultMessage:
        "{skipped} isn’t set up on this computer, so this uses {used}.",
    },
  }),
);

/** One line when Automatic skipped a preferred harness, never the order. */
export const recommendedNote = (pick: RecommendedPick<RecommendedHarness>) => {
  const [first] = pick.skipped;
  return first
    ? t(txt.note, { skipped: first.title, used: pick.type.title })
    : undefined;
};
