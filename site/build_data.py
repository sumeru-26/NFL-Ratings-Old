"""Copy every season in ../ratings/<season>/ into site/public/ratings/<season>/ as
trimmed JSON files that the React app fetches, plus an index.json listing the seasons.
Re-run after regenerating or adding ratings:

    python site/build_data.py

site/public/ratings/ is fully generated: it is cleared and rebuilt on every run.
The newest season is the site's default.
"""
import json
import shutil
from pathlib import Path

SITE = Path(__file__).resolve().parent
ROOT = SITE.parent

# Display order (also the prev/next order on position pages).
ORDER = ["QB", "RB", "WR", "TE", "OL", "DL", "EDGE", "LB", "CB", "S"]
NAMES = {
    "QB": "Quarterback", "RB": "Running Back", "WR": "Wide Receiver",
    "TE": "Tight End", "OL": "Offensive Line", "DL": "Defensive Line",
    "EDGE": "Edge Rusher", "LB": "Linebacker", "CB": "Cornerback", "S": "Safety",
}


def slim_player(p):
    ratings = {}
    for k, v in p["ratings"].items():
        if v is None:
            ratings[k] = None
        elif "ovr" in v:
            ratings[k] = [v["ovr"], v.get("R"), v.get("reliability")]
        else:
            ratings[k] = {"v": v.get("value"), "rel": v.get("reliability")}
    ph = p["physical"]
    return {
        "n": p["name"], "t": p["team"], "p": p["position"], "gs": p["games_started"],
        "s": p.get("samples", {}),
        "r": ratings,
        "ph": {
            "spd": ph.get("top_speed_yps"), "acc": ph.get("acceleration_yps2"),
            "src": ph.get("speed_source"),
            "agi": (ph.get("agility") or {}).get("ovr"),
            "agiRel": (ph.get("agility") or {}).get("reliability"),
            "str": (ph.get("strength") or {}).get("ovr"),
            "strRel": (ph.get("strength") or {}).get("reliability"),
            "kg": ph.get("mass_kg"), "ht": ph.get("height_in"),
            "reach": ph.get("standing_reach_in"), "catch": ph.get("max_catch_height_in"),
            "rad": ph.get("catch_radius_yd"),
        },
    }


def dump(path, obj):
    path.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")


def main():
    src_root = ROOT / "ratings"
    out = SITE / "public" / "ratings"
    seasons = sorted((d.name for d in src_root.iterdir() if d.is_dir() and d.name.isdigit()), reverse=True)
    if not seasons:
        raise SystemExit(f"No season folders found in {src_root}")

    if out.exists():
        shutil.rmtree(out)  # generated output only; rebuilt below
    out.mkdir(parents=True)

    positions = {}  # position -> name/side/ratings (taken from the newest season)
    counts = {}  # season -> position -> {n_players, teams}
    attribution = None
    for season in seasons:
        files = {f.stem: f for f in (src_root / season).glob("*/*.json")}
        (out / season).mkdir()
        counts[season] = {}
        for pos in [p for p in ORDER if p in files] + sorted(set(files) - set(ORDER)):
            d = json.loads(files[pos].read_text(encoding="utf-8"))
            attribution = attribution or d.get("attribution")
            dump(out / season / f"{pos}.json", {
                "position": pos, "name": NAMES.get(pos, pos), "side": d["side"],
                "season": d["season"], "season_type": d.get("season_type"),
                "population": d.get("population"), "scale": d.get("scale"),
                "attribution": d.get("attribution"), "generated_at": d.get("generated_at"),
                "ratings_info": d.get("ratings_info", {}),
                "physical_info": d.get("physical_info", {}),
                "players": [slim_player(p) for p in d["players"]],
            })
            positions.setdefault(pos, {
                "position": pos, "name": NAMES.get(pos, pos), "side": d["side"],
                "ratings": list(d.get("ratings_info", {}).keys()),
                # stabilization point (k) per shrunk stat, newest season
                "k": d.get("k_used", {}),
            })
            counts[season][pos] = {
                "n_players": len(d["players"]),
                "teams": len({p["team"] for p in d["players"]}),
            }
        total = sum(c["n_players"] for c in counts[season].values())
        print(f"{season}: {len(files)} positions, {total:,} players -> public/ratings/{season}/")

    order = [p for p in ORDER if p in positions] + sorted(set(positions) - set(ORDER))
    dump(out / "index.json", {
        "seasons": [int(s) for s in seasons],  # newest first
        "default_season": int(seasons[0]),
        "attribution": attribution,
        "positions": [positions[p] for p in order],
        "counts": counts,
    })
    print("index -> public/ratings/index.json")


if __name__ == "__main__":
    main()
