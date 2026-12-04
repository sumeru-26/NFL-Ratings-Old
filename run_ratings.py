"""Build the ratings for every available season (2022-2025).

Usage (from the project folder, with the project's virtual environment):
    .venv/Scripts/python run_ratings.py

Steps:
  1. If data/processed/k_values.json is missing: run 01_data_setup.ipynb for every season
     (downloads each season into data/raw), then 02_k_values.ipynb once to measure k.
  2. For each season: run 01_data_setup.ipynb, then 03_ratings.ipynb.

To re-measure k (for example after a new season is added), delete data/processed/k_values.json.

The notebooks are executed in memory: the `year` cell in 01_data_setup.ipynb is set
for each run, and the .ipynb files on disk are left unchanged.
"""
import re
import sys
from pathlib import Path

import nbformat
from nbclient import NotebookClient
from nbclient.exceptions import CellExecutionError

ROOT = Path(__file__).resolve().parent
SETUP_NB = ROOT / "01_data_setup.ipynb"
K_NB = ROOT / "02_k_values.ipynb"
RATINGS_NB = ROOT / "03_ratings.ipynb"
K_FILE = ROOT / "data" / "processed" / "k_values.json"
YEARS = list(range(2022, 2026))
YEAR_CELL = re.compile(r"^\s*year\s*=\s*\d+\s*$", re.MULTILINE)


def run_notebook(path, year=None):
    nb = nbformat.read(path, as_version=4)
    if year is not None:
        cell = next((c for c in nb.cells if c.cell_type == "code" and YEAR_CELL.search(c.source)), None)
        if cell is None:
            raise RuntimeError(f"No 'year = ...' cell found in {path.name}")
        cell.source = YEAR_CELL.sub(f"year = {year}", cell.source)
    client = NotebookClient(nb, timeout=None, resources={"metadata": {"path": str(ROOT)}})
    client.execute()


def main():
    step = "starting"
    try:
        if not K_FILE.exists():
            for year in YEARS:
                step = f"[{year}] data setup"
                print(f"[{year}] Running data setup notebook...")
                run_notebook(SETUP_NB, year)
            step = "k values"
            print(f"Running k values notebook ({YEARS[0]}-{YEARS[-1]})...")
            run_notebook(K_NB)

        for year in YEARS:
            step = f"[{year}] data setup"
            print(f"[{year}] Running data setup notebook...")
            run_notebook(SETUP_NB, year)
            step = f"[{year}] rating generation"
            print(f"[{year}] Running rating generation notebook...")
            run_notebook(RATINGS_NB)
    except CellExecutionError as e:
        print(f"{step} failed. Error from the notebook:\n{e}")
        sys.exit(1)

    print(f"Finished. Ratings written to {ROOT / 'ratings'}")


if __name__ == "__main__":
    main()
