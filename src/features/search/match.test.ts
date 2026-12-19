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
    ["fizz-team", "fizz-team", MatchRank.exact, "[fizz-team]"],
    ["fizz-team-notes", "fizz-team", MatchRank.prefix, "[fizz-team]-notes"],
    ["old fizz-team", "fizz-team", MatchRank.wordStart, "old [fizz-team]"],
    ["myfizz-team", "fizz-team", MatchRank.substring, "my[fizz-team]"],
    ["fizz-hive-team", "fizz-team", MatchRank.wordRuns, "[fizz-]hive-[team]"],
    [
      "team-launch-planning",
      "tlp",
      MatchRank.wordRuns,
      "[t]eam-[l]aunch-[p]lanning",
    ],
    [
      "fizz-community",
      "fizz community",
      MatchRank.wordRuns,
      "[fizz]-[community]",
    ],
    ["fizz-hive-team", "team fizz", MatchRank.words, "[fizz]-hive-[team]"],
    ["fizz-steam-team", "zz-team", MatchRank.words, "fi[zz]-steam-[team]"],
    ["myfizz-steam", "fizz-team", MatchRank.words, "my[fizz]-s[team]"],
    ["q-and-a", "a q", MatchRank.words, "[q]-and-[a]"],
    ["काम-की", "की काम", MatchRank.words, "[काम]-[की]"],
  ])("%s for %s", (label, needle, rank, underlined) => {
    expect(matchName(label, needle)?.rank).toBe(rank);
    expect(marked(label, needle)).toBe(underlined);
  });

  it.each([
    ["fizz-internal-investments", "fizz-team"],
    ["Colmenis-alerts monitor false alarm tuning", "fizz-team"],
    ["https://github.com/example-org/fizz-app/pulls", "fizz-team"],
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
