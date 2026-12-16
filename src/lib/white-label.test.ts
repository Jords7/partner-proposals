import { describe, expect, it } from "vitest";
import { whiteLabelProblems } from "./white-label";

describe("whiteLabelProblems", () => {
  it("blocks the studio name on partner branded pages", () => {
    expect(whiteLabelProblems(["Made by Jords+Co"], "partner")).toEqual(["Jords+Co"]);
    expect(whiteLabelProblems(["see jords.co.uk"], "partner")).toEqual(["jords.co.uk"]);
    expect(whiteLabelProblems(["Jords & Co"], "partner")).toEqual(["Jords & Co"]);
  });
  it("allows the studio name when co-branded", () => {
    expect(whiteLabelProblems(["Jords+Co and Secret Sauce"], "co_branded")).toEqual([]);
  });
  it("always blocks internal tool names", () => {
    expect(whiteLabelProblems(["Drafted with Otto"], "co_branded")).toEqual(["Otto"]);
    expect(whiteLabelProblems(["claude wrote this"], "partner")).toEqual(["claude"]);
  });
  it("passes clean copy", () => {
    expect(whiteLabelProblems(["A new website for Acme", "Mace AI pitch deck"], "partner")).toEqual([]);
  });
});
