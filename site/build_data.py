"""Copy the rating JSONs in ../ratings/<season>/ into site/public/ratings/ as
trimmed JSON files that the React app fetches. Re-run after regenerating the
ratings:

    python site/build_data.py            # defaults to season 2025
    python site/build_data.py --season 2025
"""
import argparse
import json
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
            ratings[k] = [v["ovr"], v.get("R")]
        else:
            ratings[k] = {"v": v.get("value")}
    ph = p["physical"]
    return {
        "n": p["name"], "t": p["team"], "p": p["position"], "gs": p["games_started"],
        "s": p.get("samples", {}),
        "r": ratings,
        "ph": {
            "spd": ph.get("top_speed_yps"), "acc": ph.get("acceleration_yps2"),
            "src": ph.get("speed_source"),
            "agi": (ph.get("agility") or {}).get("ovr"),
            "str": (ph.get("strength") or {}).get("ovr"),
            "kg": ph.get("mass_kg"), "ht": ph.get("height_in"),
            "reach": ph.get("standing_reach_in"), "catch": ph.get("max_catch_height_in"),
            "rad": ph.get("catch_radius_yd"),
        },
    }


def dump(path, obj):
    path.write_text(json.dumps(obj, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--season", default="2025")
    season = ap.parse_args().season
    src = ROOT / "ratings" / season
    out = SITE / "public" / "ratings"
    out.mkdir(parents=True, exist_ok=True)

    files = {f.stem: f for f in src.glob("*/*.json")}
    if not files:
        raise SystemExit(f"No rating files found in {src}")
    index = []
    attribution = None
    for pos in [p for p in ORDER if p in files] + sorted(set(files) - set(ORDER)):
        d = json.loads(files[pos].read_text(encoding="utf-8"))
        attribution = attribution or d.get("attribution")
        dump(out / f"{pos}.json", {
            "position": pos, "name": NAMES.get(pos, pos), "side": d["side"],
            "season": d["season"], "season_type": d.get("season_type"),
            "population": d.get("population"), "scale": d.get("scale"),
            "attribution": d.get("attribution"), "generated_at": d.get("generated_at"),
            "ratings_info": d.get("ratings_info", {}),
            "physical_info": d.get("physical_info", {}),
            "players": [slim_player(p) for p in d["players"]],
        })
        index.append({
            "position": pos, "name": NAMES.get(pos, pos), "side": d["side"],
            "n_players": len(d["players"]),
            "ratings": list(d.get("ratings_info", {}).keys()),
            "teams": len({p["team"] for p in d["players"]}),
        })
        print(f"{pos:5s} {len(d['players']):4d} players -> public/ratings/{pos}.json")

    dump(out / "index.json", {"season": int(season), "attribution": attribution, "positions": index})
    print("index -> public/ratings/index.json")


if __name__ == "__main__":
    main()
