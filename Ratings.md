# How the ratings work

Where the numbers come from, how each one is calculated, and which parts are still estimates.

## Contents

- [The short version](#the-short-version)
- [Where the data comes from](#where-the-data-comes-from)
- [Who gets rated](#who-gets-rated)
- [From stats to a rating](#from-stats-to-a-rating)
- [Separating players from teammates](#separating-players-from-teammates)
- [Measuring k](#measuring-k)
- [Reliability](#reliability)
- [Formulas by position](#formulas-by-position): [QB](#qb) · [RB](#rb) · [WR / TE](#wr--te) · [OL](#ol) · [DL](#dl) · [EDGE](#edge) · [LB](#lb) · [CB](#cb) · [S](#s)
- [Physical ratings](#physical-ratings)
- [Limits](#limits)
- [Terms](#terms)

## The short version

Every rating starts as a per-play stat from real games. It's compared with what an average player would do in the same situations, pulled toward average when there's little data, and converted to a score where 50 is an average starter at that position.

Ratings compare players within a position. A 70 at QB and a 70 at CB both mean "better than about 70% of starters at that position," not that the two players are equally good.

## Where the data comes from

Everything is free, public data from NFL regular seasons, loaded through nflverse. No paid data (like PFF grades) is used. Each season is rated on its own, using only that season's games (k

| Source | What it gives | Used for |
|---|---|---|
| Play-by-play | Every play, with EPA, completion probability, air yards, tackles and penalties | Almost every rate stat |
| Next Gen Stats | Season tracking stats: time to throw, separation, cushion, rush yards over expected | QB processing, route running, RB vision |
| FTN charting | Hand-charted tags: play action, catchable ball, drops, contested catches, blitzers | Accuracy, hands, splitting by play type |
| Participation | Which 22 players were on the field each play, plus pressure and man/zone tags | Denominators, teammate adjustment, starters |
| PFR advanced stats | Pressures, blitzes, broken and missed tackles, coverage targets and yards allowed | Pass rush, tackling, coverage |
| Rosters, depth charts, combine | Height, weight, age, position slot, 40 time, bench, vertical, 3-cone, shuttle | Position groups, physical ratings |

## Who gets rated

Starters only. A player counts as a starter if he was on the field for his team's first offensive or defensive snap of at least one game that season. "Average" always means the average starter at that position, so a backup-heavy group doesn't drag the scale down.

Positions come from rosters and depth charts. Defensive linemen are split into interior (DL) and edge (EDGE) by their depth-chart slot and their team's base front: in a 3-4, the ends are interior and the outside linebackers rush the edge; in a 4-3, the ends are the edge.

The models that set expectations and adjust for teammates are fit on *every* play of the season, including backups, so they have as much data as possible.

## From stats to a rating

Every rating goes through the same steps. Each fixes one way raw stats mislead.

### Step 1: Use rates, not totals

Totals reward playing time. A pass rusher with 10 sacks on 600 snaps isn't better than one with 8 on 300. So every stat is divided by its opportunities: pressures per pass-rush snap, yards per route run, drops per catchable target.

### Step 2: Compare with what was expected

A 5-yard completion on 3rd and 2 isn't the same as one on 3rd and 10. For each play, a model predicts what an average player would produce in that exact situation. The player gets credit for the difference, called over expected (OE):

$$
\text{OE} = \frac{1}{n}\sum_{i=1}^{n}\Big(y_i - E[\,y_i \mid \text{situation}_i\,]\Big)
$$

Here $y_i$ is what happened on play $i$ and $E[y_i]$ is what the model expected. Some expectations come ready-made from nflverse (completion probability, expected yards after catch, rush yards over expected). The rest were fit on that season's plays:

| Model predicts | From | Used in |
|---|---|---|
| Catchable ball | Air yards, throw direction, down, distance | QB accuracy |
| Rush yards | Down, distance, field position, box count, formation, score, clock | Run model |
| Run success | Down, distance, field position, box count | RB vision |
| Short-yardage conversion | Distance, field position, box count | RB power |
| Completion by depth | Air yards | Coverage |

Each play is scored by a model that never saw it (5-fold out-of-fold predictions), so the expectations aren't flattered by memorizing the data.

### Step 3: Pull small samples toward average

A QB who completes 4 of 5 deep throws isn't really an 80% deep passer. Small samples swing wildly, so each stat is blended with the position average, weighted by how much data the player has:

$$
\hat{x} = \frac{n\,x + k\,\mu}{n + k}
$$

$x$ is his observed rate, $n$ his sample size, $\mu$ the position average and $k$ the stat's shrink strength. With $n = k$, he's pulled halfway to average. Noisy stats (interceptions, fumbles) get a large $k$; stable ones (pressure rate) get a small one. [How k is measured](#measuring-k) is explained below.

> **Example (made-up numbers)**
>
> Deep CPOE uses $k = 147$ attempts. Say the average starter's deep CPOE is 0 and a QB's is +15.
>
> $$ \text{20 attempts: } \frac{20(15) + 147(0)}{20 + 147} = 1.8 \qquad \text{200 attempts: } \frac{200(15) + 147(0)}{200 + 147} = 8.6 $$
>
> Same observed number, very different confidence.

### Step 4: Put everything on one scale

Stats come in different units (percentages, yards, EPA). Each is converted to a z-score: how many standard deviations he is from the average starter at his position.

$$
z = \frac{\hat{x} - \mu_{\text{pos}}}{\sigma_{\text{pos}}}
$$

The spread $\sigma_{\text{pos}}$ comes from players with a meaningful sample (at least a quarter of $k$), weighted by sample size. For stats where lower is better, like drops or missed tackles, the sign is flipped so higher is always better. In the formulas below, $Z(\cdot)$ means steps 3 and 4 together: shrink, then standardize.

### Step 5: Blend related stats

Most ratings combine a few stats with fixed weights $w_j$ that add up to 1. The result is divided by its own spread so it's a z-score again. This is the rating $R$, the number a simulation would use:

$$
R = \frac{\sum_j w_j\, z_j}{\operatorname{sd}\!\left(\sum_j w_j\, z_j\right)}
$$

### Step 6: Convert to 0–99

The 0–99 number is $R$ run through the normal curve $\Phi$. It's for reading only; nothing is calculated from it.

$$
\text{Rating} = \operatorname{round}\big(99\,\Phi(R)\big)
$$

| R (z-score) | −2 | −1 | 0 | +0.5 | +1 | +2 |
|---|---|---|---|---|---|---|
| **Rating** | 2 | 16 | 50 | 68 | 83 | 97 |

A few ratings describe style rather than skill (QB aggressiveness and scramble tendency) or a probability (OL penalty rate). Those skip steps 4–6 and are kept as percentages.

## Separating players from teammates

A lineman's pressure rate depends on the four linemen next to him and the rushers across from him. To pull those apart, one big regression looks at every play at once. Each player on the field gets a coefficient, and the model finds the set of coefficients that best explains all the outcomes. A player's coefficient is his value with teammates and opponents accounted for.

A ridge penalty $\lambda \sum \theta^2$ keeps every coefficient near zero unless the data clearly says otherwise. Players with few snaps stay close to average. The strength $\lambda$ is chosen by 5-fold cross-validation.

### Pressure model (every dropback)

$$
\operatorname{logit} P(\text{pressure}_i) = \alpha + \sum_{j \in \text{OL}(i)} b_j + \sum_{k \in \text{DL}(i)} d_k + \gamma_1\,\text{TTT}_i + \gamma_2\,\text{PA}_i + \gamma_3\,\text{rushers}_i
$$

$b_j$ is offensive lineman $j$'s effect on pressure (negative is good), $d_k$ is pass rusher $k$'s (positive is good). Time to throw, play action and number of rushers are controlled for, so a lineman isn't blamed for a QB holding the ball. It's refit on dropbacks over 3 seconds (OL anchor) and on blitzes (OL awareness).

### Run model (every designed run)

$$
\text{RYOE}_i = \sum_{j \in \text{offense}(i)} w_{ij}\,\beta^{\text{run}}_j \; - \sum_{k \in \text{defense}(i)} \beta^{\text{run}}_k + \varepsilon_i, \qquad w_{ij} = \begin{cases} 2 & \text{lineman at the run's gap} \\ 1 & \text{otherwise} \end{cases}
$$

RYOE is rush yards over expected, capped to $[-15, 25]$ yards so one long run doesn't dominate. Positive $\beta^{\text{run}}$ is good on both sides of the ball. When the play-by-play gives only a side (left, middle, right), the double credit is split across the linemen on that side.

### Explosive-pass model (every pass attempt)

$$
\operatorname{logit} P(\text{20+ yard completion}_i) = \alpha + \sum_{k \in \text{defense}(i)} e_k + \gamma^{\top} s_i
$$

$e_k$ is defender $k$'s effect on giving up big plays; $s_i$ is down and distance. Safety range uses $-e_k$.

## Measuring k

$k$ is a stat's stabilization point: the sample size where a player's own numbers and the position average count equally. A stat that mostly reflects skill settles quickly and gets a small $k$. A stat that mostly reflects luck needs a big sample and gets a large one.

To measure it, all four seasons (2022–2025) are pooled. Each player-season is one sample, and a player's talent is assumed not to change within a season. Stats are measured within each position, and each player is compared with his position's average that season, so differences between roles don't count as skill.

The spread of players' observed rates comes from two things: real differences in talent, plus luck.

$$
\operatorname{Var}(x_i) \approx \tau^2 + \frac{\sigma^2}{n_i}
$$

$\sigma^2$ is the play-to-play noise: how much single plays vary for the same player, measured within each player's own plays. $\tau^2$ is the true-talent spread: how much players really differ. It's what's left of the spread between players after removing the noise expected from each one's sample size. Then:

$$
k = \frac{\sigma^2}{\tau^2}
$$

This is the $k$ that makes the shrink formula in step 3 exact. Resampling players 200 times gives a 90% range for each estimate. As a check, each player's plays are also split randomly in half 50 times, and the correlation $r$ between halves gives a second estimate:

$$
k_{\text{split}} = \frac{n_{\text{half}}\,(1 - r)}{r}
$$

> **Example**
>
> Deep CPOE for QBs measured $k \approx 147$ attempts. A starter with 50 deep attempts keeps about a quarter of his own number, $50 / (50 + 147) \approx 0.25$, and the rest comes from the position average.

If the talent spread comes out at zero or below, the stat shows **no repeatable skill**: $k$ is infinite and everyone is set to the position average. QB completion percentage under pressure is one example.

Some inputs aren't measured this way and keep the spec's starting $k$: stats that aren't averages of plays (90th-percentile air yards, longest completion). The teammate regressions use their ridge penalty as $k$, per play: $\lambda$ for the run model, and $1 / \big(C\,\bar{p}(1-\bar{p})\big)$ for the pressure and explosive-pass models, where $C$ is the inverse penalty and $\bar{p}$ the average outcome rate.

## Reliability

Every rating has a reliability score from 0 to 1: how much of the rating comes from the player's own data rather than the position average. It uses the same $n$ and $k$ as the shrink step:

$$
\text{reliability} = \frac{n}{n + k}
$$

That's exactly the weight the shrink formula puts on his own numbers, since $\hat{x} = \text{reliability}\cdot x + (1 - \text{reliability})\cdot\mu$. A score of 0 means the rating is just the position average; near 1 means it's almost all his own data.

- Blended ratings average their parts' reliabilities with the same weights: $\sum_j w_j\,\text{reliability}_j$.
- Teammate regressions use $n$ = plays he was on the field for, and $k$ = the ridge penalty per play.
- Physical inputs are 1 if measured and 0 if filled with the position average. Strength with no bench press is $0.6(1) + 0.4(0) = 0.6$.
- Fallback ratings that measure nothing about the skill (play recognition, RB pass protection) and stats with no repeatable skill are 0.

> **Example**
>
> With $k = 147$: 40 attempts gives $40/187 \approx 0.21$; 150 attempts gives $150/297 \approx 0.51$.

Reliability depends on how noisy a stat is, not only on playing time. Even full-time starters can score low on stats that take many seasons to stabilize, like interceptions or contested catches.

## Formulas by position

$Z(\cdot)$ means shrink toward average, then standardize (steps 3–4). A minus sign in front of $Z$ means lower is better. $k$ is each stat's [measured](#measuring-k) stabilization point, listed by stat when a rating has several. ∞ means no repeatable skill was found, so everyone gets the position average for that stat; "spec" marks the spec's starting value where nothing could be measured. $v_{\max}$ and $a_0$ are top speed and acceleration from the [physical ratings](#physical-ratings). The $k$ values listed here were last updated 12/3/2026.

### QB

Dropbacks (pass attempts + sacks + scrambles) are the main denominator. Spikes and throwaways are left out of accuracy stats.

**Short accuracy:** Completing and placing short throws better than an average QB would on the same throws.

$$
R = 0.6\,Z(\text{CPOE}_{\,\text{air} < 10}) + 0.4\,Z(\text{CBOE}_{\,\text{air} < 10})
$$

*k:* CPOE 236 attempts · CBOE 272 attempts

**Deep accuracy:** The same idea on throws of 20+ air yards.

$$
R = 0.6\,Z(\text{CPOE}_{\,\text{air} \ge 20}) + 0.4\,Z(\text{CBOE}_{\,\text{air} \ge 20})
$$

*k:* CPOE 147 attempts · CBOE 125 attempts

**Arm strength:** How far he regularly throws, his longest completion in the air, and accuracy on long throws across the field.

$$
R = 0.5\,Z(\text{air yards}_{90\text{th pct}}) + 0.3\,Z(\text{longest completed air distance}) + 0.2\,Z(\text{CPOE}_{\,20+,\ \text{far sideline}})
$$

*k:* 90th-pct air yards 150 attempts (spec) · longest air distance 150 attempts (spec) · far-sideline CPOE 180 attempts

**Processing:** Getting the ball out quicker than expected for how deep he throws and how much play action he uses, and doing damage when he throws fast.

$$
R = 0.5\left(-Z(\text{TTT residual})\right) + 0.5\,Z(\text{EPA on throws} \le 2.5\text{ s})
$$

*k:* time to throw 50 attempts · quick-throw EPA 186 attempts

**Decision making:** Avoiding throws that should be intercepted, and producing when kept clean.

$$
R = 0.5\left(-Z(\text{INT-worthy rate})\right) + 0.2\left(-Z(\text{INT rate})\right) + 0.3\,Z(\text{EPA per clean dropback})
$$

*k:* INT-worthy rate 399 attempts · INT rate 798 attempts · clean EPA 154 dropbacks

**Accuracy under pressure:** How much his accuracy holds up when pressured, compared with his own clean-pocket accuracy.

$$
R = Z(\text{CPOE}_{\text{pressured}} - \text{CPOE}_{\text{clean}})
$$

*k:* ∞ (no repeatable skill)

**Pocket presence:** Avoiding sacks when pressure arrives, and still making plays.

$$
R = 0.6\left(-Z\!\left(\frac{\text{sacks}}{\text{pressures}}\right)\right) + 0.4\,Z(\text{EPA per pressured dropback})
$$

*k:* sacks per pressure 82 pressures · pressured EPA 176 pressures

**Throw on the run:** Accuracy on throws from outside the pocket.

$$
R = Z(\text{CPOE}_{\text{out of pocket}})
$$

*k:* 90 attempts

**Scramble ability:** Yards per scramble, plus top speed.

$$
R = 0.6\,Z\!\left(\frac{\text{scramble yards}}{\text{scramble}}\right) + 0.4\,Z(v_{\max})
$$

*k:* ∞ (no repeatable skill)

**Aggressiveness:** Style, not skill: how often he throws to a receiver with a defender within 1 yard. Kept as a percentage.

$$
\text{value} = \text{shrink}\!\left(\frac{\text{attempts into a tight window}}{\text{attempts}}\right)
$$

*k:* 439 attempts

**Scramble tendency:** Style, not skill: how often he takes off running. Kept as a probability.

$$
\text{value} = \text{shrink}\!\left(\frac{\text{scrambles}}{\text{dropbacks}}\right)
$$

*k:* 64 dropbacks

### RB

Yards before contact mostly belong to the blockers and yards after contact to the back, so they're separated before rating. Receiving ratings use the [WR / TE](#wr--te) formulas, on targets out of the backfield.

**Vision:** Gaining more than expected on his runs, and keeping the offense on schedule more often than expected.

$$
R = 0.6\,Z\!\left(\frac{\text{RYOE}}{\text{carry}}\right) + 0.4\,Z(\text{success rate} - \text{expected success rate})
$$

*k:* RYOE 655 carries · success OE 195 carries

**Elusiveness:** Making tacklers miss, on runs and after catches.

$$
R = 0.6\,Z\!\left(\frac{\text{broken tackles}}{\text{touch}}\right) + 0.4\,Z\!\left(\frac{\text{YACOE}}{\text{reception}}\right)
$$

*k:* broken tackles 893 touches · YACOE 239 receptions

**Power:** Yards after contact beyond what his yards before contact predict, converting 3rd/4th and short, and size.

$$
R = 0.5\,Z(\text{YAC}_{\text{contact}}\text{ residual}) + 0.3\,Z(\text{short-yardage conversion OE}) + 0.2\,Z(\text{weight})
$$

*k:* YAC residual 319 carries · short-yardage OE 202 short-yardage carries

**Ball security:** How rarely he fumbles. All fumbles count, lost or not, because who recovers is luck.

$$
R = -Z\!\left(\frac{\text{fumbles}}{\text{touch}}\right)
$$

*k:* 353 touches

**Pass protection:** Blocking blitzers on passing downs.

$$
R = 0 + 0.3\,Z(\text{weight})
$$

*Fallback: free data doesn't track pressures allowed by backs, so everyone starts at average and is nudged by size.*

### WR / TE

Routes run are the main denominator: pass plays where he's on the field. RBs use the same receiving formulas. $k$ is listed for WR, TE and RB.

**Route running:** How open he gets, compared with what's expected for his cushion and target depth, plus how often he's thrown to when he runs a route.

$$
R = 0.6\,Z(\text{separation residual}) + 0.4\,Z\!\left(\frac{\text{targets}}{\text{routes}}\right)
$$

*k:* separation WR 36, TE 59, RB 80 (spec) targets · targets per route WR 55, TE 60, RB 68 routes

**Release:** Getting off the line against press coverage.

$$
R = 0.7\,R_{\text{route running}} + 0.3\,Z(\text{weight})
$$

*Fallback: real press data needs tracking or paid charting, so this leans on route running plus size.*

**Hands:** How rarely he drops a ball he should catch.

$$
R = -Z\!\left(\frac{\text{drops}}{\text{catchable targets}}\right)
$$

*k:* WR 96, TE 62, RB 71 catchable targets

**Contested catch:** Catching the ball with a defender right on him, helped by how high he can reach.

$$
R = 0.7\,Z(\text{catch rate on contested targets}) + 0.3\,Z(\text{height} + \text{vertical})
$$

*k:* WR 325, TE 169, RB 42 contested targets

**Deep threat:** Production on deep balls per route run, plus top speed.

$$
R = 0.625\,Z\!\left(\frac{\text{yards on 20+ air-yard targets}}{\text{routes}}\right) + 0.375\,Z(v_{\max})
$$

*k:* WR 640, TE ∞, RB ∞ routes

*The spec's third term (deep separation) needs per-play tracking, so it was dropped and the other weights (0.5, 0.3) rescaled to sum to 1.*

**Yards after catch:** Yards gained after the catch beyond what's expected, plus tackles broken.

$$
R = 0.7\,Z\!\left(\frac{\text{YACOE}}{\text{reception}}\right) + 0.3\,Z\!\left(\frac{\text{broken tackles}}{\text{reception}}\right)
$$

*k:* YACOE WR 45, TE 65, RB 239 receptions · broken tackles WR 192, TE 922, RB ∞ receptions

**Run blocking:** His team-adjusted value from the run model: how much better runs go with him on the field.

$$
R = Z(\beta^{\text{run}}_j)
$$

### OL

Box scores barely track linemen, so they're rated by what happens with them on the field, using the pressure and run models.

**Pass blocking:** His team-adjusted value from the pressure model. A negative $b$ means fewer pressures with him on the field.

$$
R = Z(-b_j)
$$

**Run blocking:** His value from the run model. He counts double on runs through his gap.

$$
R = Z(\beta^{\text{run}}_j)
$$

**Anchor:** Holding up on long-developing dropbacks, plus size and strength.

$$
R = 0.4\,Z(-b_j^{\,\text{TTT} > 3\text{ s}}) + 0.3\,Z(\text{weight}) + 0.3\,Z(\text{bench reps})
$$

**Awareness:** How much better (or worse) he is against blitzes than on normal dropbacks.

$$
R = Z(-b_j^{\,\text{blitz}}) - Z(-b_j)
$$

**Penalty rate:** Chance of a flag per snap. Lower is better. Kept as a probability.

$$
\text{value} = \text{shrink}\!\left(\frac{\text{holds} + \text{false starts}}{\text{offensive snaps}}\right)
$$

*k:* 2,227 snaps

### DL

Interior linemen. Pass-rush snaps are dropbacks with him on the field.

**Pass rush:** How often he pressures the QB, plus his team-adjusted pressure value $d$ from the pressure model.

$$
R = 0.5\,Z\!\left(\frac{\text{pressures}}{\text{pass-rush snap}}\right) + 0.3\,Z(d_k) + 0.2\,Z\!\left(\frac{\text{QB hits} + \text{sacks}}{\text{pass-rush snap}}\right)
$$

*k:* pressures 666 pass-rush snaps · hits + sacks 600 pass-rush snaps

**Run defense:** Stopping runs short, plus his team-adjusted value from the run model.

$$
R = 0.5\,Z\!\left(\frac{\text{run stops}}{\text{run snap}}\right) + 0.5\,Z(\beta^{\text{run}}_k)
$$

*k:* 222 run snaps

**Block shedding:** Getting off his block fast enough to make tackles near the line.

$$
R = Z\!\left(\frac{\text{tackles on runs of} \le 2\text{ yd}}{\text{run snap}}\right)
$$

*k:* 293 run snaps

**Finishing:** Turning pressure into sacks. Heavily shrunk, since much of this is luck.

$$
R = Z\!\left(\frac{\text{sacks}}{\text{pressures}}\right)
$$

*k:* 251 pressures

**Tackling:** How rarely he misses a tackle he attempts.

$$
R = -Z\!\left(\frac{\text{missed}}{\text{tackles} + \text{missed}}\right)
$$

*k:* 50 tackle attempts

**Play recognition:** How fast he reacts after the snap.

$$
R = 0
$$

*Needs player-tracking data, which isn't in the free dataset. Everyone is set to the position average (50) for now.*

**Power rush:** Winning with strength through the middle.

$$
R = 0.5\,R_{\text{pass rush}} + 0.3\,Z(\text{weight}) + 0.2\,Z(\text{bench reps})
$$

### EDGE

Edge rushers: 4-3 defensive ends and 3-4 outside linebackers, based on each team's depth chart and base front. The first six ratings use the same formulas as [DL](#dl), with their own $k$ values.

| Rating | k |
|---|---|
| Pass rush | pressures 340 · hits + sacks 416 pass-rush snaps |
| Run defense | 329 run snaps |
| Block shedding | 308 run snaps |
| Finishing | 506 pressures |
| Tackling | 69 tackle attempts |
| Play recognition | none (set to average) |

**Speed rush:** Winning around the corner with burst.

$$
R = 0.625\,R_{\text{pass rush}} + 0.375\,Z(a_0)
$$

*Acceleration stands in for the 10-yard split. The spec's time-to-pressure term needs tracking data, so it was dropped and the weights rescaled.*

### LB

Coverage snaps are dropbacks on the field minus times blitzed. $s_{\text{zone}}$ and $s_{\text{man}}$ are his team's share of zone and man coverage (see [Limits](#limits)).

**Run fit:** Filling the right gap and stopping runs short.

$$
R = 0.5\,Z\!\left(\frac{\text{run stops}}{\text{run snap}}\right) + 0.5\,Z(\beta^{\text{run}}_k)
$$

*k:* 239 run snaps

**Pursuit:** Speed, plus chasing down plays that get past the line.

$$
R = 0.6\,Z(v_{\max}) + 0.4\,Z\!\left(\frac{\text{tackles on 10+ yd plays}}{\text{snap}}\right)
$$

*k:* 880 snaps

**Zone coverage:** Allowing few yards and completions in coverage, weighted toward zone-heavy teams.

$$
R = 0.6\left(-Z\!\left(\tfrac{\text{yards}}{\text{cov. snap}}\right)\right) + 0.4\left(-Z(\text{comp. \% OE})\right), \quad n \to n \cdot s_{\text{zone}}
$$

*k:* yards 458 coverage snaps · comp. % OE 179 targets

**Man coverage:** The same stats, weighted toward man-heavy teams.

$$
\text{same formula}, \quad n \to n \cdot s_{\text{man}}
$$

*k:* yards 458 coverage snaps · comp. % OE 179 targets

*The spec limits this to targets against RBs and TEs; free data can't tell which targets those were.*

**Blitz:** Getting home when sent, plus burst (acceleration stands in for the 10-yard split).

$$
R = 0.7\,Z\!\left(\frac{\text{pressures}}{\text{times blitzed}}\right) + 0.3\,Z(a_0)
$$

*k:* 106 blitzes

**Tackling:** Same formula as [DL](#dl). *k:* 159 tackle attempts

**Play recognition:** Set to average ($R = 0$), as for [DL](#dl).

### CB

Coverage snaps are the denominator. Targets per coverage snap matter most: great corners rarely get thrown at.

**Man coverage:** Not getting targeted, allowing few yards, and allowing fewer completions than expected.

$$
R = 0.35\left(-Z\!\left(\tfrac{\text{targets}}{\text{cov. snap}}\right)\right) + 0.35\left(-Z\!\left(\tfrac{\text{yards}}{\text{cov. snap}}\right)\right) + 0.3\left(-Z(\text{comp. \% OE})\right), \quad n \to n \cdot s_{\text{man}}
$$

*k:* targets 411 coverage snaps · yards 827 coverage snaps · comp. % OE 122 targets

**Press:** Jamming receivers at the line.

$$
R = 0.6\,R_{\text{man}} + 0.2\,Z(\text{weight}) + 0.2\,Z(\text{height})
$$

*Fallback: real press data is paid. Height stands in for arm length, which isn't in the combine data.*

**Zone coverage:** Allowing few yards, keeping completions short, and breaking on the ball.

$$
R = 0.5\left(-Z\!\left(\tfrac{\text{yards}}{\text{cov. snap}}\right)\right) + 0.3\left(-Z\!\left(\tfrac{\text{air yards completed}}{\text{target}}\right)\right) + 0.2\,R_{\text{ball skills}}, \quad n \to n \cdot s_{\text{zone}}
$$

*k:* yards 827 coverage snaps · air yards per target 115 targets

**Ball skills:** How often he picks off or breaks up a pass thrown his way.

$$
R = Z\!\left(\frac{\text{INT} + \text{passes defensed}}{\text{targets}}\right)
$$

*k:* 1,351 targets

**Recovery speed:** Catching back up after losing at the route break.

$$
R = 0.7\,Z(v_{\max}) + 0.3\,Z(a_0)
$$

**Tackling:** Same formula as [DL](#dl). *k:* 116 tackle attempts

**Play recognition:** Set to average ($R = 0$), as for [DL](#dl).

### S

Safeties use the cornerback coverage formulas, plus range and run support.

**Range:** Speed, plus his team-adjusted value from the explosive-pass model (fewer 20+ yard completions with him on the field).

$$
R = 0.4\,Z(v_{\max}) + 0.6\,Z(-e_j)
$$

**Zone coverage:** Same formula as [CB](#cb).

*k:* yards 1,470 coverage snaps · air yards per target 71 targets

**Man coverage:** Same formula as [CB](#cb).

*k:* targets 208 coverage snaps · yards 1,470 coverage snaps · comp. % OE 226 targets

*The spec limits this to targets against TEs and slot receivers; free data can't tell which targets those were.*

**Run support:** Coming downhill to stop runs short.

$$
R = Z\!\left(\frac{\text{run stops}}{\text{run snap}}\right)
$$

*k:* 130 run snaps

**Ball skills:** Same formula as [CB](#cb). *k:* 436 targets

**Tackling:** Same formula as [DL](#dl). *k:* 196 tackle attempts

**Play recognition:** Set to average ($R = 0$), as for [DL](#dl).

## Physical ratings

Every player gets these, based on the combine and roster. They're kept in real units (yards per second, pounds, inches) where possible.

### Top speed and acceleration

A sprint is modeled as speed rising toward a ceiling $v_{\max}$. Distance covered by time $t$:

$$
d(t) = v_{\max}\left(t - \tau\left(1 - e^{-t/\tau}\right)\right)
$$

Setting $d(t_{40}) = 40$ yards and solving gives top speed from the 40-yard dash time. Acceleration at the start is $v_{\max}/\tau$:

$$
v_{\max} = \frac{40}{t_{40} - \tau\left(1 - e^{-t_{40}/\tau}\right)}, \qquad a_0 = \frac{v_{\max}}{\tau}, \qquad \tau = 0.65\text{ s}
$$

The free combine data has no 10-yard split, so $\tau$ can't be fit per player. It's fixed at 0.65 s, which matches a typical split for a 4.5 forty. That means acceleration here is tied to top speed rather than measured separately. Players lose speed with age, so $v_{\max}$ drops 1% per season after 28:

$$
v_{\max} \leftarrow v_{\max}\,\big(1 - 0.01\,\max(0,\ \text{age} - 28)\big)
$$

> **Example**
>
> A 4.40 forty gives $v_{\max} = 40 / (4.40 - 0.65(1 - e^{-4.40/0.65})) \approx 10.66$ yd/s (21.8 mph) and $a_0 \approx 16.4$ yd/s². At age 31 that becomes 10.34 yd/s (21.2 mph).

Players with no recorded 40 get their position's average speed.

### Agility, strength and reach

$$
\text{Agility} = 0.5\left(-Z(\text{3-cone})\right) + 0.5\left(-Z(\text{shuttle})\right)
$$

$$
\text{Strength} = 0.6\,Z(\text{weight}) + 0.4\,Z(\text{bench reps})
$$

Both are within position and on the 0–99 scale. Missing drills count as average. Reach is estimated from height, since arm length isn't in the combine data:

$$
\text{standing reach} \approx 1.33\,h
$$

$$
\text{max catch height} = \text{standing reach} + \text{vertical}
$$

$$
\text{catch radius (yd)} \approx \frac{0.44\,h}{36} + 0.5
$$

$h$ is height in inches; arm length is estimated as $0.44\,h$ and the 0.5 yd is a lunge.

## Limits

- **One season at a time.** Each season's ratings use only that season's games, so a player's ratings in different seasons are calculated independently. The plan is to blend in prior seasons at lower weight (1.0, 0.6, 0.3) so one fluky year doesn't define a player.
- **No tracking data.** Play recognition needs frame-by-frame tracking, so it's set to average for everyone. Release, deep-threat separation and speed-rush timing use simpler stand-ins.
- **No paid data.** RB pass protection, CB press and WR release use free fallbacks (mostly size and related ratings). Linemen are rated only through the on-field regressions.
- **Man vs. zone is inferred.** Free data doesn't say which coverage a defender was in when targeted. Man and zone start from the same coverage stats; each one's sample is scaled by how often his team played that coverage ($n \to n \cdot s$), so a defender on a zone-heavy team keeps his zone rating close to his stats and has his man rating pulled toward average.
- **Some shrink strengths are still guesses.** Most $k$ values are measured from 2022–2025, but a few inputs still use the spec's starting values (see [Measuring k](#measuring-k)).
- **Not yet validated.** The real test is whether one season's ratings predict the next season's performance better than that season's raw stats do.

## Terms

| Term | Meaning |
|---|---|
| CPOE | Completion percentage over expected: completions minus the completion probability of each throw. |
| CBOE | Catchable-ball rate over expected: how often his throws were catchable, minus what the throw's depth and direction predict. |
| EPA | Expected points added: how much a play changed the offense's expected points. |
| RYOE | Rush yards over expected, given the blocking box, down, distance and field position. |
| YACOE | Yards after catch over expected. |
| TTT | Time to throw, from snap to release. |
| TTT residual | Time to throw minus what's expected for his average target depth and play-action rate. |
| Separation residual | Separation at the catch point minus what's expected for his cushion and target depth. |
| Pressure | A hurry, QB hit or sack. |
| Run stop | A tackle on a run that didn't gain positive EPA. |
| Coverage snap | A dropback where the defender was on the field and didn't blitz. |
| k (stabilization point) | The sample size where a player's own data and the position average count equally. |
| Reliability | $n / (n + k)$: the share of a rating that comes from the player's own data. |
| Starter | On the field for his team's first offensive or defensive snap of a game. |

---

Data: FTN Data via nflverse (CC-BY-SA 4.0); nflverse, Next Gen Stats, Pro Football Reference. Ratings follow the *NFL Sim: Player Ratings Spec*, with the departures noted above.
