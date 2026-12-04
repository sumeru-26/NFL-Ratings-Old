# NFL-Ratings

Ratings for NFL players by position, calculated using real game data.

- **Seasons:** the 2022–2025 regular seasons
- **Positions:** QB, RB, WR, TE, OL, DL (interior), EDGE, LB, CB, S
- **Players:** everyone who started at least one game, meaning they were on the field for their team's first offensive or defensive snap
- **Scale:** 0–99 within each position. 50 is an average starter

## How the ratings work

Every rating goes through the same pipeline. The specific functions are in [rating_blocks.py](rating_blocks.py).

1. Each stat is divided by its opportunities, for example pressures per pass-rush snap.
2. A model predicts what an average player would do on each play. The player is credited with the difference between what happened and that prediction.
3. Small samples are pulled toward the position average: `x̂ = (n·x + k·μ) / (n + k)`. `k` is the stat's stabilization point, measured from the data.
4. Each stat is standardized within the position so different units can be combined.
5. Related stats are combined with fixed weights into one rating `R`, which is a z-score.
6. For display, `Rating = round(99 · Φ(R))`.

Players whose results depend heavily on teammates, such as offensive and defensive linemen, are rated with ridge regressions over every play: one for pressure, one for runs and one for explosive passes. These regressions give each player credit for their own share of the result, separate from teammates and opponents.

Every rating also has a reliability score, `n / (n + k)`: the share of the rating that comes from the player's own data rather than the position average. On the site, ratings with reliability below 0.3 are marked with an asterisk (*).

Physical ratings (top speed, acceleration, agility, strength and reach) come from combine and roster data.

For a full breakdown of the math, including rating formulas by position, see [Ratings.md](Ratings.md).

## Data

All data is free and loaded through [nflverse](https://github.com/nflverse) with `nflreadpy`.  Nflverse pools data from play-by-play, Next Gen Stats, FTN charting, participation, PFR advanced stats, rosters, depth charts and combine results. No paid data such as PFF grades is used.

## Project layout

| Path | What it is |
|---|---|
| [01_data_setup.ipynb](01_data_setup.ipynb) | Downloads and caches the raw data for one season (`data/raw/`), then builds the joined play and player tables (`data/processed/`). |
| [02_k_values.ipynb](02_k_values.ipynb) | Pools all seasons to measure each stat's stabilization point `k` and writes `data/processed/k_values.json`. |
| [03_ratings.ipynb](03_ratings.ipynb) | Calculates every rating for the season set in notebook 01 and writes `ratings/<year>/{offense,defense}/<POS>.json`. |
| [rating_blocks.py](rating_blocks.py) | Shared functions: over expected, shrinkage, z-scores, blending, scaling, reliability. |
| [run_ratings.py](run_ratings.py) | Runs all three notebooks for every season (2022-2025), without changing the notebook files. |
| [ratings/](ratings/) | Generated ratings, sorted by position and year |
| [site/](site/) | The React + Vite website. |

`data/` is git-ignored and is rebuilt by the notebooks. 

## Generating the ratings

Requires Python 3.10+.

```bash
python -m venv .venv
.venv/Scripts/activate        # Windows; use `source .venv/bin/activate` on macOS/Linux
pip install -r requirements.txt
```

Run `python run_ratings.py`. It generates the ratings for every season (2022-2025):

1. If `data/processed/k_values.json` doesn't exist yet, it runs `01_data_setup.ipynb` for every season to cache the data, then `02_k_values.ipynb` once to measure k.
2. For each season, it runs `01_data_setup.ipynb` and then `03_ratings.ipynb`.

To re-measure k (for example after adding a season), delete `data/processed/k_values.json` and run the script again. Without `k_values.json`, notebook 03 falls back to the spec's starting `k` values and prints a warning.

To work on a single season interactively, set `year` in the first cell of `01_data_setup.ipynb`, run it, then run `03_ratings.ipynb`.

## Running the site

Requires Node.js.

```bash
cd site
npm install
npm run data      # copy ../ratings into public/ratings as smaller JSON files
npm run dev       # local dev server
npm run build     # static build in site/dist
```

Run `npm run data` again whenever the ratings change. The site uses hash routing and relative asset paths, so the build works on static hosts such as GitHub Pages without any server setup.

## Limits

- Each season is rated on its own games only. Prior seasons are not blended in yet.
- No player-tracking data is used, so play recognition is set to average for everyone, and some ratings use simpler stand-ins.
- Man vs. zone coverage is estimated from each team's coverage mix, because free data doesn't say which coverage a defender was in when targeted.
- The ratings have not yet been checked for whether they predict the next season's results.

## License

[MIT](LICENSE)
