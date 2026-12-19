import { describe, expect, it } from "vitest";
import { MatchRank, matchName } from "./match";

/** The label with its matched code points in brackets. */
const marked = (label: string, needle: string) => {
  const found = matchName(label, needle);
  if (!found) return undefined;
  const at = new Set(found.positions);
  return [...label]
    .map((char, index) => (at.has(index) ? `[${char}]` : char))
    .join("")
    .replaceAll("][", "");
};

describe("matchName", () => {
  it.each([
    ["colmenis-team", "colmenis-team", MatchRank.exact, "[colmenis-team]"],
    [
      "colmenis-team-notes",
      "colmenis-team",
      MatchRank.prefix,
      "[colmenis-team]-notes",
    ],
    [
      "old colmenis-team",
      "colmenis-team",
      MatchRank.wordStart,
      "old [colmenis-team]",
    ],
    [
      "mycolmenis-team",
      "colmenis-team",
      MatchRank.substring,
      "my[colmenis-team]",
    ],
    [
      "colmenis-hive-team",
      "colmenis-team",
      MatchRank.wordRuns,
      "[colmenis-]hive-[team]",
    ],
    [
      "team-launch-planning",
      "tlp",
      MatchRank.wordRuns,
      "[t]eam-[l]aunch-[p]lanning",
    ],
    [
      "colmenis-community",
      "colmenis community",
      MatchRank.wordRuns,
      "[colmenis]-[community]",
    ],
    [
      "colmenis-hive-team",
      "team colmenis",
      MatchRank.words,
      "[colmenis]-hive-[team]",
    ],
    ["colmenis-steam-team", "zz-team", MatchRank.words, "bu[zz]-steam-[team]"],
    [
      "mycolmenis-steam",
      "colmenis-team",
      MatchRank.words,
      "my[colmenis]-s[team]",
    ],
    ["q-and-a", "a q", MatchRank.words, "[q]-and-[a]"],
    ["काम-की", "की काम", MatchRank.words, "[काम]-[की]"],
  ])("%s for %s", (label, needle, rank, underlined) => {
    expect(matchName(label, needle)?.rank).toBe(rank);
    expect(marked(label, needle)).toBe(underlined);
  });

  it.each([
    ["colmenis-internal-investments", "colmenis-team"],
    ["Colmenis-alerts monitor false alarm tuning", "colmenis-team"],
    ["https://github.com/example-org/colmenis-app/pulls", "colmenis-team"],
    ["general", "gnrl"],
    ["general", "-"],
    ["quality", "q&a"],
    ["काम", "की"],
    ["बाकी-काम", "की काम"],
    ["abc-cafe\u0301s", "e\u0301 abc"],
    ["काम-कल", "मक"],
  ])("%s does not match %s", (label, needle) => {
    expect(matchName(label, needle)).toBeUndefined();
  });
});
