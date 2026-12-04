import { useEffect } from "react";
import { Link } from "react-router-dom";
import { useIndex } from "../lib/data.js";
import { POSITION_FORMULAS } from "../lib/methodFormulas.js";
import { LOW_RELIABILITY } from "../lib/charts.js";
import TopBar from "../components/TopBar.jsx";
import Footer from "../components/Footer.jsx";
import Tex from "../components/Tex.jsx";
import Toc from "../components/Toc.jsx";

const t = String.raw;
const posId = (pos) => "m-pos-" + pos.replace(/[^A-Z]/g, "");

const TOC = [
  {
    title: "Method",
    items: [
      { id: "m-short", label: "The short version" },
      { id: "m-data", label: "Where the data comes from" },
      { id: "m-who", label: "Who gets rated" },
      { id: "m-pipeline", label: "From stats to a rating" },
      { id: "m-adjust", label: "Separating teammates" },
      { id: "m-k", label: "Measuring k" },
      { id: "m-reliability", label: "Reliability" },
    ],
  },
  { title: "Formulas", items: POSITION_FORMULAS.map((p) => ({ id: posId(p.pos), label: p.pos })) },
  {
    title: "More",
    items: [
      { id: "m-physical", label: "Physical ratings" },
      { id: "m-limits", label: "Limits" },
      { id: "m-terms", label: "Terms" },
    ],
  },
];

/** In-page link. Hash routing owns the URL hash, so scroll instead of navigating. */
function JumpLink({ to, children }) {
  return (
    <a
      href={`#${to}`}
      onClick={(e) => {
        e.preventDefault();
        document.getElementById(to)?.scrollIntoView();
      }}
    >
      {children}
    </a>
  );
}

function Section({ id, title, children }) {
  return (
    <section className="doc-section" id={id}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Step({ n, title, children }) {
  return (
    <div className="step">
      <div className="step-n" aria-hidden="true">{n}</div>
      <div className="step-body">
        <h3>
          <span className="sr-only">Step {n}: </span>
          {title}
        </h3>
        {children}
      </div>
    </div>
  );
}

/** One shrunk stat's k for the given positions, e.g. "WR 36, TE 59 targets" or "∞ (no repeatable skill)". */
function kText(part, positions, kByPos) {
  const vals = positions
    .map((pos) => ({ pos, e: kByPos[pos]?.[part.stat] }))
    .filter((v) => v.e !== undefined);
  if (!vals.length) return null;
  const num = (e) => (e.k == null ? "∞" : Math.round(e.k).toLocaleString());
  if (vals.length === 1) {
    const { e } = vals[0];
    if (e.k == null) return "∞ (no repeatable skill)";
    return `${num(e)} ${part.unit}${e.source === "spec" ? " (spec)" : ""}`;
  }
  const body = vals.map(({ pos, e }) => `${pos} ${num(e)}${e.source === "spec" ? " (spec)" : ""}`).join(", ");
  return `${body} ${part.unit}`;
}

function RatingFormula({ r, positions, kByPos }) {
  const ks = (r.k || [])
    .map((part) => ({ part, text: kText(part, positions, kByPos) }))
    .filter((x) => x.text);
  return (
    <div className="fx">
      <div className="fx-name">{r.name}</div>
      <div className="fx-body">
        <p>{r.text}</p>
        <Tex block>{r.tex}</Tex>
        {(ks.length > 0 || r.note) && (
          <div className="fx-meta">
            {ks.length > 0 && (
              <ul className="fx-ks" aria-label="Stabilization points">
                {ks.map(({ part, text }) => (
                  <li key={part.stat} className="fx-k">
                    k = {text}
                    {ks.length > 1 && <span className="fx-k-label"> · {part.label}</span>}
                  </li>
                ))}
              </ul>
            )}
            {r.note && <span className="fx-note">{r.note}</span>}
          </div>
        )}
      </div>
    </div>
  );
}

export default function Method() {
  const idx = useIndex();
  const kByPos = Object.fromEntries(idx.positions.map((p) => [p.position, p.k || {}]));
  // Starters per season, as a range across the seasons on the site
  const perSeason = Object.values(idx.counts).map((c) => Object.values(c).reduce((a, p) => a + p.n_players, 0));
  const fmt = (n) => n.toLocaleString();
  const starterRange =
    Math.min(...perSeason) === Math.max(...perSeason)
      ? fmt(perSeason[0])
      : `${fmt(Math.min(...perSeason))}–${fmt(Math.max(...perSeason))}`;
  useEffect(() => {
    document.title = "How the Ratings Work";
  }, []);

  return (
    <>
      <TopBar current="method" />
      <main className="wrap">
        <section className="pos-head">
          <div className="crumb">
            <Link to="/">All positions</Link> / Method
          </div>
          <div className="pos-title">
            <h1>How the ratings work</h1>
          </div>
          <p className="pos-sub">
            Where the numbers come from, how each one is calculated, and what's still an estimate.
          </p>
        </section>

        <div className="layout">
          <Toc groups={TOC} selector=".doc-section" />
          <article className="doc">
            <Section id="m-short" title="The short version">
              <p>
                Every rating starts as a per-play stat from real games. It's compared with what an average
                player would do in the same situations, pulled toward average when there's little data, and converted to a
                score where <strong>50 is an average starter</strong> at that position.
              </p>
              <p>
                Ratings compare players <em>within</em> a position. A 70 at QB and a 70 at CB both mean "better than about
                70% of starters at that position," not that the two players are equally good.
              </p>
            </Section>

            <Section id="m-data" title="Where the data comes from">
              <p>
                Everything is free, public data from NFL regular seasons, loaded through <strong>nflverse</strong>. No
                paid data (like PFF grades) is used. Each season is rated on its own, using only that season's games, and
                you can switch seasons on the home page or any position page.
              </p>
              <div className="table-wrap">
                <table className="doc-table">
                  <thead>
                    <tr>
                      <th>Source</th>
                      <th>What it gives</th>
                      <th>Used for</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Play-by-play</td>
                      <td>Every play, with EPA, completion probability, air yards, tackles and penalties</td>
                      <td>Almost every rate stat</td>
                    </tr>
                    <tr>
                      <td>Next Gen Stats</td>
                      <td>Season tracking stats: time to throw, separation, cushion, rush yards over expected</td>
                      <td>QB processing, route running, RB vision</td>
                    </tr>
                    <tr>
                      <td>FTN charting</td>
                      <td>Hand-charted tags: play action, catchable ball, drops, contested catches, blitzers</td>
                      <td>Accuracy, hands, splitting by play type</td>
                    </tr>
                    <tr>
                      <td>Participation</td>
                      <td>Which 22 players were on the field each play, plus pressure and man/zone tags</td>
                      <td>Denominators, teammate adjustment, starters</td>
                    </tr>
                    <tr>
                      <td>PFR advanced stats</td>
                      <td>Pressures, blitzes, broken and missed tackles, coverage targets and yards allowed</td>
                      <td>Pass rush, tackling, coverage</td>
                    </tr>
                    <tr>
                      <td>Rosters, depth charts, combine</td>
                      <td>Height, weight, age, position slot, 40 time, bench, vertical, 3-cone, shuttle</td>
                      <td>Position groups, physical ratings</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </Section>

            <Section id="m-who" title="Who gets rated">
              <p>
                <strong>About {starterRange} starters per season.</strong> A player counts as a starter if he was on the
                field for his team's first offensive or defensive snap of at least one game that season. "Average" always means the
                average starter at that position, so a backup-heavy group doesn't drag the scale down.
              </p>
              <p>
                Positions come from rosters and depth charts. Defensive linemen are split into interior (DL) and edge
                (EDGE) by their depth-chart slot and their team's base front: in a 3-4, the ends are interior and the outside
                linebackers rush the edge; in a 4-3, the ends are the edge.
              </p>
              <p>
                The models that set expectations and adjust for teammates are fit on <em>every</em> play of the season,
                including backups, so they have as much data as possible.
              </p>
            </Section>

            <Section id="m-pipeline" title="From stats to a rating">
              <p>Every rating goes through the same steps. Each fixes one way raw stats mislead.</p>

              <Step n={1} title="Use rates, not totals">
                <p>
                  Totals reward playing time. A pass rusher with 10 sacks on 600 snaps isn't better than one with 8 on 300.
                  So every stat is divided by its opportunities: pressures per pass-rush snap, yards per route run, drops per
                  catchable target.
                </p>
              </Step>

              <Step n={2} title="Compare with what was expected">
                <p>
                  A 5-yard completion on 3rd and 2 isn't the same as one on 3rd and 10. For each play, a model predicts what
                  an average player would produce in that exact situation. The player gets credit for the difference, called{" "}
                  <strong>over expected (OE)</strong>:
                </p>
                <Tex block>{t`\text{OE} = \frac{1}{n}\sum_{i=1}^{n}\Big(y_i - E[\,y_i \mid \text{situation}_i\,]\Big)`}</Tex>
                <p>
                  Here <Tex>{t`y_i`}</Tex> is what happened on play <Tex>i</Tex> and <Tex>{t`E[y_i]`}</Tex> is what the model
                  expected. Some expectations come ready-made from nflverse (completion probability, expected yards after
                  catch, rush yards over expected). The rest were fit on that season's plays:
                </p>
                <div className="table-wrap">
                  <table className="doc-table">
                    <thead>
                      <tr>
                        <th>Model predicts</th>
                        <th>From</th>
                        <th>Used in</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td>Catchable ball</td><td>Air yards, throw direction, down, distance</td><td>QB accuracy</td></tr>
                      <tr><td>Rush yards</td><td>Down, distance, field position, box count, formation, score, clock</td><td>Run model</td></tr>
                      <tr><td>Run success</td><td>Down, distance, field position, box count</td><td>RB vision</td></tr>
                      <tr><td>Short-yardage conversion</td><td>Distance, field position, box count</td><td>RB power</td></tr>
                      <tr><td>Completion by depth</td><td>Air yards</td><td>Coverage</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="small">
                  Each play is scored by a model that never saw it (5-fold out-of-fold predictions), so the expectations
                  aren't flattered by memorizing the data.
                </p>
              </Step>

              <Step n={3} title="Pull small samples toward average">
                <p>
                  A QB who completes 4 of 5 deep throws isn't really an 80% deep passer. Small samples swing wildly, so each
                  stat is blended with the position average, weighted by how much data the player has:
                </p>
                <Tex block>{t`\hat{x} = \frac{n\,x + k\,\mu}{n + k}`}</Tex>
                <p>
                  <Tex>x</Tex> is his observed rate, <Tex>n</Tex> his sample size, <Tex>{t`\mu`}</Tex> the position average and{" "}
                  <Tex>k</Tex> the stat's <strong>shrink strength</strong>. With <Tex>n = k</Tex>, he's pulled halfway to
                  average. Noisy stats (interceptions, fumbles) get a large <Tex>k</Tex>; stable ones (pressure rate) get a
                  small one. <JumpLink to="m-k">How k is measured</JumpLink> is explained below.
                </p>
                <div className="example">
                  <div className="example-h">Example (made-up numbers)</div>
                  Deep CPOE uses <Tex>k = 147</Tex> attempts. Say the average starter's deep CPOE is 0 and a QB's is +15.
                  <Tex block>{t`\text{20 attempts: } \frac{20(15) + 147(0)}{20 + 147} = 1.8 \qquad \text{200 attempts: } \frac{200(15) + 147(0)}{200 + 147} = 8.6`}</Tex>
                  Same observed number, very different confidence.
                </div>
              </Step>

              <Step n={4} title="Put everything on one scale">
                <p>
                  Stats come in different units (percentages, yards, EPA). Each is converted to a{" "}
                  <strong>z-score</strong>: how many standard deviations he is from the average starter at his position.
                </p>
                <Tex block>{t`z = \frac{\hat{x} - \mu_{\text{pos}}}{\sigma_{\text{pos}}}`}</Tex>
                <p>
                  The spread <Tex>{t`\sigma_{\text{pos}}`}</Tex> comes from players with a meaningful sample (at least a quarter of{" "}
                  <Tex>k</Tex>), weighted by sample size. For stats where lower is better, like drops or missed tackles, the sign
                  is flipped so higher is always better. In the formulas below, <Tex>{t`Z(\cdot)`}</Tex> means steps 3 and 4
                  together: shrink, then standardize.
                </p>
              </Step>

              <Step n={5} title="Blend related stats">
                <p>
                  Most ratings combine a few stats with fixed weights <Tex>{t`w_j`}</Tex> that add up to 1. The result is divided by
                  its own spread so it's a z-score again. This is the rating <Tex>R</Tex>, the number a simulation would use:
                </p>
                <Tex block>{t`R = \frac{\sum_j w_j\, z_j}{\operatorname{sd}\!\left(\sum_j w_j\, z_j\right)}`}</Tex>
              </Step>

              <Step n={6} title="Convert to 0–99 for display">
                <p>
                  The 0–99 number on the charts is <Tex>R</Tex> run through the normal curve <Tex>{t`\Phi`}</Tex>. It's for
                  reading only; nothing is calculated from it.
                </p>
                <Tex block>{t`\text{Rating} = \operatorname{round}\big(99\,\Phi(R)\big)`}</Tex>
                <div className="table-wrap">
                  <table className="doc-table scale-table">
                    <thead>
                      <tr><th>R (z-score)</th><td>−2</td><td>−1</td><td>0</td><td>+0.5</td><td>+1</td><td>+2</td></tr>
                    </thead>
                    <tbody>
                      <tr><th>Rating</th><td>2</td><td>16</td><td>50</td><td>68</td><td>83</td><td>97</td></tr>
                    </tbody>
                  </table>
                </div>
                <p className="small">
                  A few ratings describe style rather than skill (QB aggressiveness and scramble tendency) or a probability
                  (OL penalty rate). Those skip steps 4–6 and are shown as percentages.
                </p>
              </Step>
            </Section>

            <Section id="m-adjust" title="Separating players from teammates">
              <p>
                A lineman's pressure rate depends on the four linemen next to him and the rushers across from him. To pull those
                apart, one big regression looks at every play at once. Each player on the field gets a coefficient, and the
                model finds the set of coefficients that best explains all the outcomes. A player's coefficient is his
                value with teammates and opponents accounted for.
              </p>
              <p>
                A <strong>ridge penalty</strong> <Tex>{t`\lambda \sum \theta^2`}</Tex> keeps every coefficient near zero unless the
                data clearly says otherwise. Players with few snaps stay close to average. The strength{" "}
                <Tex>{t`\lambda`}</Tex> is chosen by 5-fold cross-validation.
              </p>

              <h3>Pressure model (every dropback)</h3>
              <Tex block>{t`\operatorname{logit} P(\text{pressure}_i) = \alpha + \sum_{j \in \text{OL}(i)} b_j + \sum_{k \in \text{DL}(i)} d_k + \gamma_1\,\text{TTT}_i + \gamma_2\,\text{PA}_i + \gamma_3\,\text{rushers}_i`}</Tex>
              <p>
                <Tex>{t`b_j`}</Tex> is offensive lineman <Tex>j</Tex>'s effect on pressure (negative is good), <Tex>{t`d_k`}</Tex> is
                pass rusher <Tex>k</Tex>'s (positive is good). Time to throw, play action and number of rushers are controlled
                for, so a lineman isn't blamed for a QB holding the ball. It's refit on dropbacks over 3 seconds (OL anchor)
                and on blitzes (OL awareness).
              </p>

              <h3>Run model (every designed run)</h3>
              <Tex block>{t`\text{RYOE}_i = \sum_{j \in \text{offense}(i)} w_{ij}\,\beta^{\text{run}}_j \; - \sum_{k \in \text{defense}(i)} \beta^{\text{run}}_k + \varepsilon_i, \qquad w_{ij} = \begin{cases} 2 & \text{lineman at the run's gap} \\ 1 & \text{otherwise} \end{cases}`}</Tex>
              <p>
                RYOE is rush yards over expected, capped to <Tex>{t`[-15, 25]`}</Tex> yards so one long run doesn't dominate.
                Positive <Tex>{t`\beta^{\text{run}}`}</Tex> is good on both sides of the ball. When the play-by-play gives only a side
                (left, middle, right), the double credit is split across the linemen on that side.
              </p>

              <h3>Explosive-pass model (every pass attempt)</h3>
              <Tex block>{t`\operatorname{logit} P(\text{20+ yard completion}_i) = \alpha + \sum_{k \in \text{defense}(i)} e_k + \gamma^{\top} s_i`}</Tex>
              <p>
                <Tex>{t`e_k`}</Tex> is defender <Tex>k</Tex>'s effect on giving up big plays; <Tex>{t`s_i`}</Tex> is down and distance.
                Safety range uses <Tex>{t`-e_k`}</Tex>.
              </p>
            </Section>

            <Section id="m-k" title="Measuring k">
              <p>
                <Tex>k</Tex> is a stat's <strong>stabilization point</strong>: the sample size where a player's own numbers and the
                position average count equally. A stat that mostly reflects skill settles quickly and gets a small{" "}
                <Tex>k</Tex>. A stat that mostly reflects luck needs a big sample and gets a large one.
              </p>
              <p>
                To measure it, all four seasons (2022–2025) are pooled. Each player-season is one sample, and a player's
                talent is assumed not to change within a season. Stats are measured within each position, and each player is
                compared with his position's average that season, so differences between roles don't count as skill.
              </p>
              <p>The spread of players' observed rates comes from two things: real differences in talent, plus luck.</p>
              <Tex block>{t`\operatorname{Var}(x_i) \approx \tau^2 + \frac{\sigma^2}{n_i}`}</Tex>
              <p>
                <Tex>{t`\sigma^2`}</Tex> is the <strong>play-to-play noise</strong>: how much single plays vary for the same
                player, measured within each player's own plays. <Tex>{t`\tau^2`}</Tex> is the <strong>true-talent spread</strong>:
                how much players really differ. It's what's left of the spread between players after removing the noise
                expected from each one's sample size. Then:
              </p>
              <Tex block>{t`k = \frac{\sigma^2}{\tau^2}`}</Tex>
              <p>
                This is the <Tex>k</Tex> that makes the shrink formula in step 3 exact. Resampling players 200 times gives a 90%
                range for each estimate. As a check, each player's plays are also split randomly in half 50 times, and the
                correlation <Tex>r</Tex> between halves gives a second estimate:
              </p>
              <Tex block>{t`k_{\text{split}} = \frac{n_{\text{half}}\,(1 - r)}{r}`}</Tex>
              <div className="example">
                <div className="example-h">Example</div>
                Deep CPOE for QBs measured <Tex>k \approx 147</Tex> attempts. A starter with 50 deep attempts keeps about
                a quarter of his own number, <Tex>{t`50 / (50 + 147) \approx 0.25`}</Tex>, and the rest comes from the
                position average.
              </div>
              <p>
                If the talent spread comes out at zero or below, the stat shows <strong>no repeatable skill</strong>:{" "}
                <Tex>k</Tex> is infinite and everyone is set to the position average. QB completion percentage under pressure
                is one example.
              </p>
              <p className="small">
                Some inputs aren't measured this way and keep the spec's starting <Tex>k</Tex>: stats that aren't averages of
                plays (90th-percentile air yards, longest completion). The teammate regressions use their ridge penalty as{" "}
                <Tex>k</Tex>, per play: <Tex>{t`\lambda`}</Tex> for the run model, and{" "}
                <Tex>{t`1 / \big(C\,\bar{p}(1-\bar{p})\big)`}</Tex> for the pressure and explosive-pass models, where{" "}
                <Tex>C</Tex> is the inverse penalty and <Tex>{t`\bar{p}`}</Tex> the average outcome rate.
              </p>
            </Section>

            <Section id="m-reliability" title="Reliability">
              <p>
                Every rating has a <strong>reliability score</strong> from 0 to 1: how much of the rating comes from the
                player's own data rather than the position average. It uses the same <Tex>n</Tex> and <Tex>k</Tex> as the
                shrink step:
              </p>
              <Tex block>{t`\text{reliability} = \frac{n}{n + k}`}</Tex>
              <p>
                That's exactly the weight the shrink formula puts on his own numbers, since{" "}
                <Tex>{t`\hat{x} = \text{reliability}\cdot x + (1 - \text{reliability})\cdot\mu`}</Tex>. A score of 0 means the
                rating is just the position average; near 1 means it's almost all his own data.
              </p>
              <ul className="doc-list">
                <li>
                  <strong>Blended ratings</strong> average their parts' reliabilities with the same weights:{" "}
                  <Tex>{t`\sum_j w_j\,\text{reliability}_j`}</Tex>.
                </li>
                <li>
                  <strong>Teammate regressions</strong> use <Tex>n</Tex> = plays he was on the field for, and <Tex>k</Tex> = the
                  ridge penalty per play.
                </li>
                <li>
                  <strong>Physical inputs</strong> are 1 if measured and 0 if filled with the position average. Strength with no
                  bench press is <Tex>{t`0.6(1) + 0.4(0) = 0.6`}</Tex>.
                </li>
                <li>
                  <strong>Fallback ratings</strong> that measure nothing about the skill (play recognition, RB pass protection) and
                  stats with no repeatable skill are 0. Those charts say a reliability score can't be calculated.
                </li>
              </ul>
              <div className="example">
                <div className="example-h">Example</div>
                With <Tex>k = 147</Tex>: 40 attempts gives <Tex>{t`40/187 \approx 0.21`}</Tex>; 150 attempts gives{" "}
                <Tex>{t`150/297 \approx 0.51`}</Tex>.
              </div>
              <p>
                <strong>The current cutoff is {LOW_RELIABILITY}.</strong> On the position pages, a player whose reliability for
                a rating is below {LOW_RELIABILITY} has an asterisk (*) after his name on that chart. Hover any bar to see the
                exact score. On physical charts, the asterisk instead means some of his combine data was missing and the
                position average was used.
              </p>
              <p className="small">
                Reliability depends on how noisy a stat is, not only on playing time. Even full-time starters can score low on
                stats that take many seasons to stabilize, like interceptions or contested catches.
              </p>
            </Section>

            <div className="doc-intro-formulas">
              <h2>Formulas by position</h2>
              <p>
                <Tex>{t`Z(\cdot)`}</Tex> means shrink toward average, then standardize (steps 3–4). A minus sign in front of{" "}
                <Tex>Z</Tex> means lower is better. <Tex>k</Tex> is each stat's <JumpLink to="m-k">measured</JumpLink> stabilization
                point, listed by stat when a rating has several. ∞ means no repeatable skill was found, so everyone gets the
                position average for that stat; "spec" marks the spec's starting value where nothing could be measured. <Tex>{t`v_{\max}`}</Tex> and{" "}
                <Tex>{t`a_0`}</Tex> are top speed and acceleration from the physical ratings.
              </p>
            </div>

            {POSITION_FORMULAS.map((p) => (
              <Section key={p.pos} id={posId(p.pos)} title={p.pos}>
                <p>{p.intro}</p>
                <div className="fx-list">
                  {p.ratings.map((r) => (
                    <RatingFormula key={r.name} r={r} positions={p.kPos || [p.pos]} kByPos={kByPos} />
                  ))}
                </div>
              </Section>
            ))}

            <Section id="m-physical" title="Physical ratings">
              <p>
                Every player gets these, based on the combine and roster. They're kept in real units (yards per second,
                pounds, inches) where possible.
              </p>

              <h3>Top speed and acceleration</h3>
              <p>A sprint is modeled as speed rising toward a ceiling <Tex>{t`v_{\max}`}</Tex>. Distance covered by time <Tex>t</Tex>:</p>
              <Tex block>{t`d(t) = v_{\max}\left(t - \tau\left(1 - e^{-t/\tau}\right)\right)`}</Tex>
              <p>
                Setting <Tex>{t`d(t_{40}) = 40`}</Tex> yards and solving gives top speed from the 40-yard dash time. Acceleration
                at the start is <Tex>{t`v_{\max}/\tau`}</Tex>:
              </p>
              <Tex block>{t`v_{\max} = \frac{40}{t_{40} - \tau\left(1 - e^{-t_{40}/\tau}\right)}, \qquad a_0 = \frac{v_{\max}}{\tau}, \qquad \tau = 0.65\text{ s}`}</Tex>
              <p>
                The free combine data has no 10-yard split, so <Tex>{t`\tau`}</Tex> can't be fit per player. It's fixed at 0.65 s,
                which matches a typical split for a 4.5 forty. That means acceleration here is tied to top speed rather than
                measured separately. Players lose speed with age, so <Tex>{t`v_{\max}`}</Tex> drops 1% per season after 28:
              </p>
              <Tex block>{t`v_{\max} \leftarrow v_{\max}\,\big(1 - 0.01\,\max(0,\ \text{age} - 28)\big)`}</Tex>
              <div className="example">
                <div className="example-h">Example</div>
                A 4.40 forty gives <Tex>{t`v_{\max} = 40 / (4.40 - 0.65(1 - e^{-4.40/0.65})) \approx 10.66`}</Tex> yd/s (21.8 mph)
                and <Tex>{t`a_0 \approx 16.4`}</Tex> yd/s². At age 31 that becomes 10.34 yd/s (21.2 mph).
              </div>
              <p>
                Players with no recorded 40 get their position's average speed. They are marked (*) on the charts.
              </p>

              <h3>Agility, strength and reach</h3>
              <Tex block>{t`\text{Agility} = 0.5\left(-Z(\text{3-cone})\right) + 0.5\left(-Z(\text{shuttle})\right)`}</Tex>
              <Tex block>{t`\text{Strength} = 0.6\,Z(\text{weight}) + 0.4\,Z(\text{bench reps})`}</Tex>
              <p>
                Both are within position and shown on the 0–99 scale. Missing drills count as average. Reach is estimated
                from height, since arm length isn't in the combine data:
              </p>
              <Tex block>{t`\text{standing reach} \approx 1.33\,h`}</Tex>
              <Tex block>{t`\text{max catch height} = \text{standing reach} + \text{vertical}`}</Tex>
              <Tex block>{t`\text{catch radius (yd)} \approx \frac{0.44\,h}{36} + 0.5`}</Tex>
              <p className="small">
                <Tex>h</Tex> is height in inches; arm length is estimated as <Tex>{t`0.44\,h`}</Tex> and the 0.5 yd is a lunge.
              </p>
            </Section>

            <Section id="m-limits" title="Limits">
              <ul className="doc-list">
                <li>
                  <strong>One season at a time.</strong> Each season's ratings use only that season's games, so a player's
                  ratings in different seasons are calculated independently. The plan is to blend in prior seasons at lower
                  weight (1.0, 0.6, 0.3) so one fluky year doesn't define a player.
                </li>
                <li>
                  <strong>No tracking data.</strong> Play recognition needs frame-by-frame tracking, so it's set to average for
                  everyone. Release, deep-threat separation and speed-rush timing use simpler stand-ins.
                </li>
                <li>
                  <strong>No paid data.</strong> RB pass protection, CB press and WR release use free fallbacks (mostly size and
                  related ratings). Linemen are rated only through the on-field regressions.
                </li>
                <li>
                  <strong>Man vs. zone is inferred.</strong> Free data doesn't say which coverage a defender was in when targeted.
                  Man and zone start from the same coverage stats; each one's sample is scaled by how often his team played
                  that coverage (<Tex>{t`n \to n \cdot s`}</Tex>), so a defender on a zone-heavy team keeps his zone rating close
                  to his stats and has his man rating pulled toward average.
                </li>
                <li>
                  <strong>Some shrink strengths are still guesses.</strong> Most <Tex>k</Tex> values are measured from
                  2022–2025, but a few inputs still use the spec's starting values (see <JumpLink to="m-k">Measuring k</JumpLink>).
                </li>
                <li>
                  <strong>Not yet validated.</strong> The real test is whether one season's ratings predict the next
                  season's performance better than that season's raw stats do.
                </li>
              </ul>
            </Section>

            <Section id="m-terms" title="Terms">
              <dl className="terms">
                <dt>CPOE</dt>
                <dd>Completion percentage over expected: completions minus the completion probability of each throw.</dd>
                <dt>CBOE</dt>
                <dd>Catchable-ball rate over expected: how often his throws were catchable, minus what the throw's depth and direction predict.</dd>
                <dt>EPA</dt>
                <dd>Expected points added: how much a play changed the offense's expected points.</dd>
                <dt>RYOE</dt>
                <dd>Rush yards over expected, given the blocking box, down, distance and field position.</dd>
                <dt>YACOE</dt>
                <dd>Yards after catch over expected.</dd>
                <dt>TTT</dt>
                <dd>Time to throw, from snap to release.</dd>
                <dt>TTT residual</dt>
                <dd>Time to throw minus what's expected for his average target depth and play-action rate.</dd>
                <dt>Separation residual</dt>
                <dd>Separation at the catch point minus what's expected for his cushion and target depth.</dd>
                <dt>Pressure</dt>
                <dd>A hurry, QB hit or sack.</dd>
                <dt>Run stop</dt>
                <dd>A tackle on a run that didn't gain positive EPA.</dd>
                <dt>Coverage snap</dt>
                <dd>A dropback where the defender was on the field and didn't blitz.</dd>
                <dt>k (stabilization point)</dt>
                <dd>The sample size where a player's own data and the position average count equally.</dd>
                <dt>Reliability</dt>
                <dd>n / (n + k): the share of a rating that comes from the player's own data. Below {LOW_RELIABILITY} is marked (*).</dd>
                <dt>Starter</dt>
                <dd>On the field for his team's first offensive or defensive snap of a game.</dd>
              </dl>
            </Section>

            <p className="attrib small">
              Data: {idx.attribution}. Ratings follow the <em>NFL Sim: Player Ratings Spec</em>, with the departures noted above.
            </p>
          </article>
        </div>
      </main>
      <Footer lines={[idx.attribution && `Data: ${idx.attribution}`]} />
    </>
  );
}
