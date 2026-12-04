// Formulas as implemented in 02_ratings.ipynb (they match the `ratings_info` notes in each
// position's JSON). Z(·) means: shrink toward the position average with strength k, then
// convert to a z-score. Every blend is re-standardized afterwards (see the Blend step).
//
// Each entry: name, tex (LaTeX), k (the shrunk stats: key into each position's k_used, a short label
// and the unit k is counted in), text (plain-English summary), optional note (fallbacks or departures
// from the spec). Each position block lists the positions whose k values it shows (kPos).
const t = String.raw;

const TACKLING = {
  name: "Tackling",
  tex: t`R = -Z\!\left(\frac{\text{missed}}{\text{tackles} + \text{missed}}\right)`,
  k: [{ stat: "missed_tackle_pct", label: "missed tackles", unit: "tackle attempts" }],
  text: "How rarely he misses a tackle he attempts.",
};
const PLAY_REC = {
  name: "Play recognition",
  tex: t`R = 0`,
  text: "How fast he reacts after the snap.",
  note: "Needs player-tracking data, which isn't in the free dataset. Everyone is set to the position average (50) for now.",
};

const RECEIVING = [
  {
    name: "Route running",
    tex: t`R = 0.6\,Z(\text{separation residual}) + 0.4\,Z\!\left(\frac{\text{targets}}{\text{routes}}\right)`,
    k: [{ stat: "ngs_separation", label: "separation", unit: "targets" }, { stat: "tprr", label: "targets per route", unit: "routes" }],
    text: "How open he gets, compared with what's expected for his cushion and target depth, plus how often he's thrown to when he runs a route.",
  },
  {
    name: "Release",
    tex: t`R = 0.7\,R_{\text{route running}} + 0.3\,Z(\text{weight})`,
    text: "Getting off the line against press coverage.",
    note: "Fallback: real press data needs tracking or paid charting, so this leans on route running plus size.",
  },
  {
    name: "Hands",
    tex: t`R = -Z\!\left(\frac{\text{drops}}{\text{catchable targets}}\right)`,
    k: [{ stat: "drop_rate", label: "drops", unit: "catchable targets" }],
    text: "How rarely he drops a ball he should catch.",
  },
  {
    name: "Contested catch",
    tex: t`R = 0.7\,Z(\text{catch rate on contested targets}) + 0.3\,Z(\text{height} + \text{vertical})`,
    k: [{ stat: "contested_rate", label: "contested catch rate", unit: "contested targets" }],
    text: "Catching the ball with a defender right on him, helped by how high he can reach.",
  },
  {
    name: "Deep threat",
    tex: t`R = 0.625\,Z\!\left(\frac{\text{yards on 20+ air-yard targets}}{\text{routes}}\right) + 0.375\,Z(v_{\max})`,
    k: [{ stat: "deep_yprr", label: "deep yards per route", unit: "routes" }],
    text: "Production on deep balls per route run, plus top speed.",
    note: "The spec's third term (deep separation) needs per-play tracking, so it was dropped and the other weights (0.5, 0.3) rescaled to sum to 1.",
  },
  {
    name: "Yards after catch",
    tex: t`R = 0.7\,Z\!\left(\frac{\text{YACOE}}{\text{reception}}\right) + 0.3\,Z\!\left(\frac{\text{broken tackles}}{\text{reception}}\right)`,
    k: [{ stat: "yacoe", label: "YACOE", unit: "receptions" }, { stat: "bt_per_rec", label: "broken tackles", unit: "receptions" }],
    text: "Yards gained after the catch beyond what's expected, plus tackles broken.",
  },
];

const COVERAGE_CB_MAN = t`R = 0.35\left(-Z\!\left(\tfrac{\text{targets}}{\text{cov. snap}}\right)\right) + 0.35\left(-Z\!\left(\tfrac{\text{yards}}{\text{cov. snap}}\right)\right) + 0.3\left(-Z(\text{comp. \% OE})\right)`;
const COVERAGE_CB_ZONE = t`R = 0.5\left(-Z\!\left(\tfrac{\text{yards}}{\text{cov. snap}}\right)\right) + 0.3\left(-Z\!\left(\tfrac{\text{air yards completed}}{\text{target}}\right)\right) + 0.2\,R_{\text{ball skills}}`;
const BALL_SKILLS = {
  name: "Ball skills",
  tex: t`R = Z\!\left(\frac{\text{INT} + \text{passes defensed}}{\text{targets}}\right)`,
  k: [{ stat: "ball_skill_rate", label: "INT + PD rate", unit: "targets" }],
  text: "How often he picks off or breaks up a pass thrown his way.",
};

const FRONT = (extra) => [
  {
    name: "Pass rush",
    tex: t`R = 0.5\,Z\!\left(\frac{\text{pressures}}{\text{pass-rush snap}}\right) + 0.3\,Z(d_k) + 0.2\,Z\!\left(\frac{\text{QB hits} + \text{sacks}}{\text{pass-rush snap}}\right)`,
    k: [{ stat: "pressure_rate", label: "pressures", unit: "pass-rush snaps" }, { stat: "hits_sacks_rate", label: "hits + sacks", unit: "pass-rush snaps" }],
    text: "How often he pressures the QB, plus his team-adjusted pressure value d from the pressure model.",
  },
  {
    name: "Run defense",
    tex: t`R = 0.5\,Z\!\left(\frac{\text{run stops}}{\text{run snap}}\right) + 0.5\,Z(\beta^{\text{run}}_k)`,
    k: [{ stat: "run_stop_rate", label: "run stops", unit: "run snaps" }],
    text: "Stopping runs short, plus his team-adjusted value from the run model.",
  },
  {
    name: "Block shedding",
    tex: t`R = Z\!\left(\frac{\text{tackles on runs of} \le 2\text{ yd}}{\text{run snap}}\right)`,
    k: [{ stat: "shed_rate", label: "tackles on short runs", unit: "run snaps" }],
    text: "Getting off his block fast enough to make tackles near the line.",
  },
  {
    name: "Finishing",
    tex: t`R = Z\!\left(\frac{\text{sacks}}{\text{pressures}}\right)`,
    k: [{ stat: "sack_per_pressure_def", label: "sacks per pressure", unit: "pressures" }],
    text: "Turning pressure into sacks. Heavily shrunk, since much of this is luck.",
  },
  TACKLING,
  PLAY_REC,
  extra,
];

export const POSITION_FORMULAS = [
  {
    pos: "QB",
    intro: "Dropbacks (pass attempts + sacks + scrambles) are the main denominator. Spikes and throwaways are left out of accuracy stats.",
    ratings: [
      {
        name: "Short accuracy",
        tex: t`R = 0.6\,Z(\text{CPOE}_{\,\text{air} < 10}) + 0.4\,Z(\text{CBOE}_{\,\text{air} < 10})`,
        k: [{ stat: "cpoe_short", label: "CPOE", unit: "attempts" }, { stat: "catch_oe_short", label: "CBOE", unit: "attempts" }],
        text: "Completing and placing short throws better than an average QB would on the same throws.",
      },
      {
        name: "Deep accuracy",
        tex: t`R = 0.6\,Z(\text{CPOE}_{\,\text{air} \ge 20}) + 0.4\,Z(\text{CBOE}_{\,\text{air} \ge 20})`,
        k: [{ stat: "cpoe_deep", label: "CPOE", unit: "attempts" }, { stat: "catch_oe_deep", label: "CBOE", unit: "attempts" }],
        text: "The same idea on throws of 20+ air yards.",
      },
      {
        name: "Arm strength",
        tex: t`R = 0.5\,Z(\text{air yards}_{90\text{th pct}}) + 0.3\,Z(\text{longest completed air distance}) + 0.2\,Z(\text{CPOE}_{\,20+,\ \text{far sideline}})`,
        k: [{ stat: "air90", label: "90th-pct air yards", unit: "attempts" }, { stat: "max_air", label: "longest air distance", unit: "attempts" }, { stat: "cpoe_far", label: "far-sideline CPOE", unit: "attempts" }],
        text: "How far he regularly throws, his longest completion in the air, and accuracy on long throws across the field.",
      },
      {
        name: "Processing",
        tex: t`R = 0.5\left(-Z(\text{TTT residual})\right) + 0.5\,Z(\text{EPA on throws} \le 2.5\text{ s})`,
        k: [{ stat: "ttt", label: "time to throw", unit: "attempts" }, { stat: "quick_epa", label: "quick-throw EPA", unit: "attempts" }],
        text: "Getting the ball out quicker than expected for how deep he throws and how much play action he uses, and doing damage when he throws fast.",
      },
      {
        name: "Decision making",
        tex: t`R = 0.5\left(-Z(\text{INT-worthy rate})\right) + 0.2\left(-Z(\text{INT rate})\right) + 0.3\,Z(\text{EPA per clean dropback})`,
        k: [{ stat: "intw_rate", label: "INT-worthy rate", unit: "attempts" }, { stat: "int_rate", label: "INT rate", unit: "attempts" }, { stat: "clean_epa", label: "clean EPA", unit: "dropbacks" }],
        text: "Avoiding throws that should be intercepted, and producing when kept clean.",
      },
      {
        name: "Accuracy under pressure",
        tex: t`R = Z(\text{CPOE}_{\text{pressured}} - \text{CPOE}_{\text{clean}})`,
        k: [{ stat: "cpoe_pressured", label: "pressured CPOE", unit: "pressured attempts" }],
        text: "How much his accuracy holds up when pressured, compared with his own clean-pocket accuracy.",
      },
      {
        name: "Pocket presence",
        tex: t`R = 0.6\left(-Z\!\left(\frac{\text{sacks}}{\text{pressures}}\right)\right) + 0.4\,Z(\text{EPA per pressured dropback})`,
        k: [{ stat: "sack_per_pressure", label: "sacks per pressure", unit: "pressures" }, { stat: "epa_pressured", label: "pressured EPA", unit: "pressures" }],
        text: "Avoiding sacks when pressure arrives, and still making plays.",
      },
      {
        name: "Throw on the run",
        tex: t`R = Z(\text{CPOE}_{\text{out of pocket}})`,
        k: [{ stat: "cpoe_oop", label: "out-of-pocket CPOE", unit: "attempts" }],
        text: "Accuracy on throws from outside the pocket.",
      },
      {
        name: "Scramble ability",
        tex: t`R = 0.6\,Z\!\left(\frac{\text{scramble yards}}{\text{scramble}}\right) + 0.4\,Z(v_{\max})`,
        k: [{ stat: "yds_per_scramble", label: "yards per scramble", unit: "scrambles" }],
        text: "Yards per scramble, plus top speed.",
      },
      {
        name: "Aggressiveness",
        tex: t`\text{value} = \text{shrink}\!\left(\frac{\text{attempts into a tight window}}{\text{attempts}}\right)`,
        k: [{ stat: "aggressiveness", label: "tight-window rate", unit: "attempts" }],
        text: "Style, not skill: how often he throws to a receiver with a defender within 1 yard. Shown as a percentage.",
      },
      {
        name: "Scramble tendency",
        tex: t`\text{value} = \text{shrink}\!\left(\frac{\text{scrambles}}{\text{dropbacks}}\right)`,
        k: [{ stat: "scramble_rate", label: "scramble rate", unit: "dropbacks" }],
        text: "Style, not skill: how often he takes off running. Kept as a probability.",
      },
    ],
  },
  {
    pos: "RB",
    intro: "Yards before contact mostly belong to the blockers and yards after contact to the back, so they're separated before rating. Receiving ratings use the WR/TE formulas below, on targets out of the backfield.",
    ratings: [
      {
        name: "Vision",
        tex: t`R = 0.6\,Z\!\left(\frac{\text{RYOE}}{\text{carry}}\right) + 0.4\,Z(\text{success rate} - \text{expected success rate})`,
        k: [{ stat: "ngs_ryoe_att", label: "RYOE", unit: "carries" }, { stat: "success_oe", label: "success OE", unit: "carries" }],
        text: "Gaining more than expected on his runs, and keeping the offense on schedule more often than expected.",
      },
      {
        name: "Elusiveness",
        tex: t`R = 0.6\,Z\!\left(\frac{\text{broken tackles}}{\text{touch}}\right) + 0.4\,Z\!\left(\frac{\text{YACOE}}{\text{reception}}\right)`,
        k: [{ stat: "bt_per_touch", label: "broken tackles", unit: "touches" }, { stat: "yacoe", label: "YACOE", unit: "receptions" }],
        text: "Making tacklers miss, on runs and after catches.",
      },
      {
        name: "Power",
        tex: t`R = 0.5\,Z(\text{YAC}_{\text{contact}}\text{ residual}) + 0.3\,Z(\text{short-yardage conversion OE}) + 0.2\,Z(\text{weight})`,
        k: [{ stat: "pfr_yac_att", label: "YAC residual", unit: "carries" }, { stat: "sy_oe", label: "short-yardage OE", unit: "short-yardage carries" }],
        text: "Yards after contact beyond what his yards before contact predict, converting 3rd/4th and short, and size.",
      },
      {
        name: "Ball security",
        tex: t`R = -Z\!\left(\frac{\text{fumbles}}{\text{touch}}\right)`,
        k: [{ stat: "fumble_rate", label: "fumbles", unit: "touches" }],
        text: "How rarely he fumbles. All fumbles count, lost or not, because who recovers is luck.",
      },
      {
        name: "Pass protection",
        tex: t`R = 0 + 0.3\,Z(\text{weight})`,
        text: "Blocking blitzers on passing downs.",
        note: "Fallback: free data doesn't track pressures allowed by backs, so everyone starts at average and is nudged by size.",
      },
    ],
  },
  {
    pos: "WR / TE",
    kPos: ["WR", "TE", "RB"],
    intro: "Routes run are the main denominator: pass plays where he's on the field. RBs use the same receiving formulas.",
    ratings: [
      ...RECEIVING,
      {
        name: "Run blocking",
        tex: t`R = Z(\beta^{\text{run}}_j)`,
        text: "His team-adjusted value from the run model: how much better runs go with him on the field.",
      },
    ],
  },
  {
    pos: "OL",
    intro: "Box scores barely track linemen, so they're rated by what happens with them on the field, using the pressure and run models.",
    ratings: [
      {
        name: "Pass blocking",
        tex: t`R = Z(-b_j)`,
        text: "His team-adjusted value from the pressure model. A negative b means fewer pressures with him on the field.",
      },
      {
        name: "Run blocking",
        tex: t`R = Z(\beta^{\text{run}}_j)`,
        text: "His value from the run model. He counts double on runs through his gap.",
      },
      {
        name: "Anchor",
        tex: t`R = 0.4\,Z(-b_j^{\,\text{TTT} > 3\text{ s}}) + 0.3\,Z(\text{weight}) + 0.3\,Z(\text{bench reps})`,
        text: "Holding up on long-developing dropbacks, plus size and strength.",
      },
      {
        name: "Awareness",
        tex: t`R = Z(-b_j^{\,\text{blitz}}) - Z(-b_j)`,
        text: "How much better (or worse) he is against blitzes than on normal dropbacks.",
      },
      {
        name: "Penalty rate",
        tex: t`\text{value} = \text{shrink}\!\left(\frac{\text{holds} + \text{false starts}}{\text{offensive snaps}}\right)`,
        k: [{ stat: "penalty_rate", label: "penalties", unit: "snaps" }],
        text: "Chance of a flag per snap. Lower is better. Kept as a probability.",
      },
    ],
  },
  {
    pos: "DL",
    intro: "Interior linemen. Pass-rush snaps are dropbacks with him on the field.",
    ratings: FRONT({
      name: "Power rush",
      tex: t`R = 0.5\,R_{\text{pass rush}} + 0.3\,Z(\text{weight}) + 0.2\,Z(\text{bench reps})`,
      text: "Winning with strength through the middle.",
    }),
  },
  {
    pos: "EDGE",
    intro: "Edge rushers: 4-3 defensive ends and 3-4 outside linebackers, based on each team's depth chart and base front.",
    ratings: FRONT({
      name: "Speed rush",
      tex: t`R = 0.625\,R_{\text{pass rush}} + 0.375\,Z(a_0)`,
      text: "Winning around the corner with burst.",
      note: "Acceleration stands in for the 10-yard split. The spec's time-to-pressure term needs tracking data, so it was dropped and the weights rescaled.",
    }),
  },
  {
    pos: "LB",
    intro: "Coverage snaps are dropbacks on the field minus times blitzed.",
    ratings: [
      {
        name: "Run fit",
        tex: t`R = 0.5\,Z\!\left(\frac{\text{run stops}}{\text{run snap}}\right) + 0.5\,Z(\beta^{\text{run}}_k)`,
        k: [{ stat: "run_stop_rate", label: "run stops", unit: "run snaps" }],
        text: "Filling the right gap and stopping runs short.",
      },
      {
        name: "Pursuit",
        tex: t`R = 0.6\,Z(v_{\max}) + 0.4\,Z\!\left(\frac{\text{tackles on 10+ yd plays}}{\text{snap}}\right)`,
        k: [{ stat: "pursuit_rate", label: "tackles on 10+ yd plays", unit: "snaps" }],
        text: "Speed, plus chasing down plays that get past the line.",
      },
      {
        name: "Zone coverage",
        tex: t`R = 0.6\left(-Z\!\left(\tfrac{\text{yards}}{\text{cov. snap}}\right)\right) + 0.4\left(-Z(\text{comp. \% OE})\right), \quad n \to n \cdot s_{\text{zone}}`,
        k: [{ stat: "yds_per_cov", label: "yards", unit: "coverage snaps" }, { stat: "comp_rate_allowed", label: "comp. % OE", unit: "targets" }],
        text: "Allowing few yards and completions in coverage, weighted toward zone-heavy teams.",
      },
      {
        name: "Man coverage",
        tex: t`\text{same formula}, \quad n \to n \cdot s_{\text{man}}`,
        k: [{ stat: "yds_per_cov", label: "yards", unit: "coverage snaps" }, { stat: "comp_rate_allowed", label: "comp. % OE", unit: "targets" }],
        text: "The same stats, weighted toward man-heavy teams.",
        note: "The spec limits this to targets against RBs and TEs; free data can't tell which targets those were.",
      },
      {
        name: "Blitz",
        tex: t`R = 0.7\,Z\!\left(\frac{\text{pressures}}{\text{times blitzed}}\right) + 0.3\,Z(a_0)`,
        k: [{ stat: "pressure_per_blitz", label: "pressures per blitz", unit: "blitzes" }],
        text: "Getting home when sent, plus burst (acceleration stands in for the 10-yard split).",
      },
      TACKLING,
      PLAY_REC,
    ],
  },
  {
    pos: "CB",
    intro: "Coverage snaps are the denominator. Targets per coverage snap matter most: great corners rarely get thrown at.",
    ratings: [
      {
        name: "Man coverage",
        tex: COVERAGE_CB_MAN + t`, \quad n \to n \cdot s_{\text{man}}`,
        k: [{ stat: "targets_per_cov", label: "targets", unit: "coverage snaps" }, { stat: "yds_per_cov", label: "yards", unit: "coverage snaps" }, { stat: "comp_rate_allowed", label: "comp. % OE", unit: "targets" }],
        text: "Not getting targeted, allowing few yards, and allowing fewer completions than expected.",
      },
      {
        name: "Press",
        tex: t`R = 0.6\,R_{\text{man}} + 0.2\,Z(\text{weight}) + 0.2\,Z(\text{height})`,
        text: "Jamming receivers at the line.",
        note: "Fallback: real press data is paid. Height stands in for arm length, which isn't in the combine data.",
      },
      {
        name: "Zone coverage",
        tex: COVERAGE_CB_ZONE + t`, \quad n \to n \cdot s_{\text{zone}}`,
        k: [{ stat: "yds_per_cov", label: "yards", unit: "coverage snaps" }, { stat: "air_per_target", label: "air yards per target", unit: "targets" }],
        text: "Allowing few yards, keeping completions short, and breaking on the ball.",
      },
      BALL_SKILLS,
      {
        name: "Recovery speed",
        tex: t`R = 0.7\,Z(v_{\max}) + 0.3\,Z(a_0)`,
        text: "Catching back up after losing at the route break.",
      },
      TACKLING,
      PLAY_REC,
    ],
  },
  {
    pos: "S",
    intro: "Safeties use the cornerback coverage formulas, plus range and run support.",
    ratings: [
      {
        name: "Range",
        tex: t`R = 0.4\,Z(v_{\max}) + 0.6\,Z(-e_j)`,
        text: "Speed, plus his team-adjusted value from the explosive-pass model (fewer 20+ yard completions with him on the field).",
      },
      {
        name: "Zone coverage",
        tex: COVERAGE_CB_ZONE + t`, \quad n \to n \cdot s_{\text{zone}}`,
        k: [{ stat: "yds_per_cov", label: "yards", unit: "coverage snaps" }, { stat: "air_per_target", label: "air yards per target", unit: "targets" }],
        text: "Same as cornerbacks.",
      },
      {
        name: "Man coverage",
        tex: COVERAGE_CB_MAN + t`, \quad n \to n \cdot s_{\text{man}}`,
        k: [{ stat: "targets_per_cov", label: "targets", unit: "coverage snaps" }, { stat: "yds_per_cov", label: "yards", unit: "coverage snaps" }, { stat: "comp_rate_allowed", label: "comp. % OE", unit: "targets" }],
        text: "Same as cornerbacks.",
        note: "The spec limits this to targets against TEs and slot receivers; free data can't tell which targets those were.",
      },
      {
        name: "Run support",
        tex: t`R = Z\!\left(\frac{\text{run stops}}{\text{run snap}}\right)`,
        k: [{ stat: "run_stop_rate", label: "run stops", unit: "run snaps" }],
        text: "Coming downhill to stop runs short.",
      },
      BALL_SKILLS,
      TACKLING,
      PLAY_REC,
    ],
  },
];
