// Written independently of the matcher. Times are UTC on 2 December 2026.
// A "clarify" case has a plausible referent but insufficient or conflicting detail.
// An "unmatched" correction refers to a record outside the supplied incident history.
export const blindCases = [
  { text: "Edit EV-004: the effective time should read 09:42.", expected: "match", target: "EV-004", from: 582 },
  { text: "Re the payments rollback in prod: we got the start wrong. It kicked in at 10:09.", expected: "match", target: "EV-007", from: 609 },
  { text: "Correction for the checkout production inventory at 09:30: Python was 3.12, not 3.11.", expected: "match", target: "EV-003", value: "3.12" },
  { text: "The payments staging inventory timestamp is two minutes late. Replace 09:30 with 09:28.", expected: "match", target: "EV-002", from: 568 },
  { text: "That 10:12 payments prod chat message misread the interpreter. It was Python 3.10.", expected: "match", target: "EV-006", value: "3.10" },
  { text: "Please amend EV-008 to 10:27; the recovered line has a typo.", expected: "match", target: "EV-008", from: 627 },
  { text: "Update the payments production baseline at 09:30 from Python 3.10 to Python 3.9.", expected: "match", target: "EV-001", value: "3.9" },
  { text: "The production payments promotion to 3.12 took effect at 10:01 rather than 10:00.", expected: "match", target: "EV-005", from: 601 },
  { text: "Fix the payments production deploy time to 10:02.", expected: "clarify", target: null },
  { text: "The 09:30 record should be 09:32.", expected: "clarify", target: null },
  { text: "Amend the rollback timestamp. I still need to check the corrected time.", expected: "clarify", target: null },
  { text: "Fix EV-007 or EV-008 to 10:19. I can't tell which journal line it was.", expected: "clarify", target: null },
  { text: "EV-007 should say 10:09 or 10:11. The operator hasn't confirmed which.", expected: "clarify", target: null },
  { text: "The payments prod runtime in one of the release-controller entries was actually 3.8.", expected: "clarify", target: null },
  { text: "09:40 UTC · Payments production promoted to Python 3.11.", expected: "duplicate", target: "EV-004" },
  { text: "10:12 UTC · I still see Python 3.11 on payments prod. Can someone confirm?", expected: "duplicate", target: "EV-006" },
  { text: "Reposting EV-007: payments production rolled back to Python 3.10 at 10:07.", expected: "duplicate", target: "EV-007" },
  { text: "Same inventory report as EV-002: payments staging, 09:30, Python 3.10.", expected: "duplicate", target: "EV-002" },
  { text: "Correct EV-999 to 10:18.", expected: "unmatched", target: null },
  { text: "Amend the warehouse production rollback to 10:11.", expected: "unmatched", target: null },
  { text: "The checkout staging rollback happened at 10:13, please correct the journal.", expected: "unmatched", target: null },
  { text: "The 10:07 inventory of the billing service needs its version changed to 3.9.", expected: "unmatched", target: null }
];
