// A second independent sample, written without inspecting predictors or output.
// "from" is the intended corrected effective minute, not the receipt minute.
export const freshCases = [
  {text:"EV-005 has the right build but the wrong clock: use 10:03 UTC.",expected:"match",target:"EV-005",from:603},
  {text:"Our staging snapshot for payments lists 3.10 at 09:30. The Python field should be 3.11.",expected:"match",target:"EV-002",value:"3.11"},
  {text:"Change the checkout production inventory's effective minute from 09:30 to 09:33, please.",expected:"match",target:"EV-003",from:573},
  {text:"I misquoted the prod payments chat. Correct the 10:12 note to Python 3.12.",expected:"match",target:"EV-006",value:"3.12"},
  {text:"The incident-room report needs correcting, but I'm still checking the right value.",expected:"clarify",target:null},
  {text:"One of the payments promotions ran Python 3.9 instead. I don't remember which release.",expected:"clarify",target:null},
  {text:"The rollback clock is off. My two notes say 10:08 and 10:10 and I haven't verified either.",expected:"clarify",target:null},
  {text:"09:30 UTC · Checkout production reports Python 3.11.",expected:"duplicate",target:"EV-003"},
  {text:"Duplicate copy of EV-005: release 1842 put production payments on Python 3.12 at 10:00.",expected:"duplicate",target:"EV-005"},
  {text:"Controller recovery journal · Payments production redeployed Python 3.12 at 10:25 UTC.",expected:"duplicate",target:"EV-008"},
  {text:"Correction for EV-742: the effective time was 09:59.",expected:"unmatched",target:null},
  {text:"Fix the inventory report for checkout staging at 09:30. Its Python version was 3.10.",expected:"unmatched",target:null}
];
