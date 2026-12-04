"""Run the data setup and ratings notebooks for one season or for every season.

Usage (from the project folder, with the project's virtual environment):
    .venv/Scripts/python run_ratings.py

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
RATINGS_NB = ROOT / "02_ratings.ipynb"
YEARS = list(range(2022, 2026))
YEAR_CELL = re.compile(r"^\s*year\s*=\s*\d+\s*$", re.MULTILINE)


def ask_yes_no(prompt):
    while True:
        answer = input(prompt).strip().lower()
        if answer in ("y", "yes"):
            return True
        if answer in ("n", "no"):
            return False
        print("Please enter y or n.")


def ask_year():
    while True:
        answer = input(f"Which year? ({YEARS[0]}-{YEARS[-1]}): ").strip()
        if answer.isdigit() and int(answer) in YEARS:
            return int(answer)
        print(f"Please enter a year from {YEARS[0]} to {YEARS[-1]}.")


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
    years = YEARS if ask_yes_no(f"Run all years ({YEARS[0]}-{YEARS[-1]})? [y/n]: ") else [ask_year()]

    for year in years:
        try:
            print(f"[{year}] Running data setup notebook...")
            run_notebook(SETUP_NB, year)
            print(f"[{year}] Running rating generation notebook...")
            run_notebook(RATINGS_NB)
        except CellExecutionError as e:
            print(f"[{year}] Failed. Error from the notebook:\n{e}")
            sys.exit(1)

    print(f"Finished. Ratings written to {ROOT / 'ratings'}")


if __name__ == "__main__":
    main()
