import {
  daysUntilOpen, isUnlocked, minOpenDate, parseDateInput, parseEmails, toDateInputValue, waitProgress, yearsFromNow,
} from "./capsules";

const now = new Date(2030, 0, 15, 12);

test("a capsule unlocks when its date arrives", () => {
  expect(isUnlocked({ openDate: new Date(2030, 0, 16) }, now)).toBe(false);
  expect(isUnlocked({ openDate: { toDate: () => new Date(2030, 0, 15) } }, now)).toBe(true);
});

test("a capsule without a readable date stays sealed", () => {
  expect(isUnlocked({}, now)).toBe(false);
  expect(isUnlocked({ openDate: "soon" }, now)).toBe(false);
});

test("a chosen date means midnight where the user is", () => {
  const date = parseDateInput("2030-01-02");
  expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([2030, 0, 2, 0]);
  expect(toDateInputValue(date)).toBe("2030-01-02");
});

test("the earliest open date is tomorrow, also just after midnight and at month end", () => {
  expect(minOpenDate(new Date(2030, 0, 15, 0, 30))).toBe("2030-01-16");
  expect(minOpenDate(new Date(2030, 11, 31, 23, 30))).toBe("2031-01-01");
});

test("emails are cleaned up, and invalid ones are reported", () => {
  expect(parseEmails("A@x.com, a@x.com ,me@x.com,, oops", "Me@x.com")).toEqual({
    emails: ["a@x.com", "oops"],
    invalid: ["oops"],
  });
});

test("counts calendar days, whatever the time of day", () => {
  expect(daysUntilOpen({ openDate: new Date(2030, 0, 16) }, new Date(2030, 0, 15, 23, 59))).toBe(1);
  expect(daysUntilOpen({ openDate: new Date(2031, 0, 15) }, now)).toBe(365);
  expect(daysUntilOpen({}, now)).toBeNull();
});

test("the wait goes from 0 to 1", () => {
  const capsule = { createdAt: new Date(2030, 0, 1), openDate: new Date(2030, 0, 11) };
  expect(waitProgress(capsule, new Date(2030, 0, 6))).toBeCloseTo(0.5);
  expect(waitProgress(capsule, new Date(2031, 0, 1))).toBe(1);
  expect(waitProgress({}, now)).toBe(0);
});

test("quick dates are the same day in a later year", () => {
  expect(yearsFromNow(5, now)).toBe("2035-01-15");
});
