import { describe, expect, test } from "bun:test";
import { getAllowedEmails, isEmailAllowed } from "../src/lib/allowed-users";

describe("allowed users", () => {
  test("empty or missing list allows nobody", () => {
    expect(isEmailAllowed("a@b.com", "")).toBe(false);
    expect(isEmailAllowed("a@b.com", undefined as unknown as string)).toBe(false);
  });
  test("matches ignoring case and spaces", () => {
    const raw = " Prerna@MeetPrerna.com , other@x.com ";
    expect(getAllowedEmails(raw)).toEqual(["prerna@meetprerna.com", "other@x.com"]);
    expect(isEmailAllowed("PRERNA@meetprerna.com", raw)).toBe(true);
    expect(isEmailAllowed("stranger@x.com", raw)).toBe(false);
  });
  test("missing email is not allowed", () => {
    expect(isEmailAllowed(null, "a@b.com")).toBe(false);
  });
});
