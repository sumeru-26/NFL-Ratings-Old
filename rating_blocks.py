"""Building blocks from the ratings spec: OE, Pool, Shrink, Z, Blend, Scale, Adj.

Every rating is built from these. Conventions:
  * Per-player tables are pandas DataFrames indexed by gsis_id.
  * A "component" is one stat inside a rating formula. `component_z` shrinks it toward the
    position mean and turns it into a z-score.
  * Components and ratings are `Comp` objects: a z-score Series plus a reliability Series.
    Reliability = n / (n + k), the share of the estimate that comes from the player's own
    data rather than the position average. A blended rating's reliability is the
    blend-weighted average of its components' reliabilities.
  * `scale` turns R into the 0-99 display number.
"""
from __future__ import annotations

import warnings
from dataclasses import dataclass

import numpy as np
import pandas as pd
import scipy.sparse as sp
from scipy.stats import norm
from sklearn.linear_model import LogisticRegressionCV, RidgeCV

# Spec weights for pooling seasons. Ratings here use only the past season, so only the
# first weight applies; `pool` still works if more seasons are passed.
POOL_WEIGHTS = (1.0, 0.6, 0.3)


@dataclass
class Comp:
    """A rating or rating component: z-score and reliability, both indexed by gsis_id."""
    z: pd.Series
    rel: pd.Series


def reliability(n: pd.Series, k: float) -> pd.Series:
    """n / (n + k): how much of a shrunk estimate is the player's own data.
    k = inf (a stat with no repeatable skill) gives 0 for everyone."""
    n = n.fillna(0).clip(lower=0)
    if not np.isfinite(k):
        return pd.Series(0.0, index=n.index)
    return n / (n + k)


def measured(x: pd.Series, index=None) -> pd.Series:
    """Reliability of a direct measurement: 1 if measured, 0 if filled with the position average."""
    x = x if index is None else x.reindex(index)
    return x.notna().astype(float)


# ---------------------------------------------------------------- OE: over expected
def over_expected(y, expected):
    """Per-play gap between what happened and what an average player would produce."""
    return np.asarray(y, dtype=float) - np.asarray(expected, dtype=float)


# ---------------------------------------------------------------- Pool
def pool(rates: list[pd.Series], ns: list[pd.Series], weights=POOL_WEIGHTS):
    """Combine seasons (most recent first). Returns (pooled rate, effective n)."""
    num = sum(w * n.fillna(0) * r.fillna(0) for w, r, n in zip(weights, rates, ns))
    den = sum(w * n.fillna(0) for w, n in zip(weights, ns))
    return (num / den.replace(0, np.nan)), den


# ---------------------------------------------------------------- Shrink
def shrink(x: pd.Series, n: pd.Series, k: float, mu: float) -> pd.Series:
    """(n·x + k·μ) / (n + k). Players with no data (n = 0) land exactly on μ."""
    n = n.fillna(0).clip(lower=0)
    if not np.isfinite(k):
        return pd.Series(mu, index=x.index, dtype=float)
    x = x.where(n > 0, mu).fillna(mu)
    return (n * x + k * mu) / (n + k)


def weighted_mean(x: pd.Series, w: pd.Series) -> float:
    m = x.notna() & w.notna() & (w > 0)
    if not m.any():
        return 0.0
    return float(np.average(x[m], weights=w[m]))


def weighted_std(x: pd.Series, w: pd.Series) -> float:
    m = x.notna() & w.notna() & (w > 0)
    if m.sum() < 2:
        return float("nan")
    mu = np.average(x[m], weights=w[m])
    return float(np.sqrt(np.average((x[m] - mu) ** 2, weights=w[m])))


# ---------------------------------------------------------------- Z
def zscore(x: pd.Series, w: pd.Series | None = None, higher_is_better=True) -> pd.Series:
    """Standardize within the position group. Missing values get 0 (position average)."""
    w = pd.Series(1.0, index=x.index) if w is None else w.reindex(x.index).fillna(0)
    mu, sd = weighted_mean(x, w), weighted_std(x, w)
    if not np.isfinite(sd) or sd == 0:
        return pd.Series(0.0, index=x.index)
    z = ((x - mu) / sd).fillna(0.0)
    return z if higher_is_better else -z


def component_z(x: pd.Series, n: pd.Series, k: float, higher_is_better=True,
                min_frac=0.25) -> Comp:
    """One formula component: shrink toward the position mean, then Z.

    x: the player's observed rate; n: his sample size in the units of k.
    μ is the sample-weighted mean of the group. σ comes from players with at least
    min_frac·k of sample, weighted by sample (the spec's "players above a minimum sample").
    Reliability is n / (n + k) with the same n and k used to shrink.
    k = inf means the stat has no repeatable skill: everyone is shrunk all the way to the
    mean, so the component is 0 (position average) with reliability 0.
    """
    n = n.reindex(x.index).fillna(0)
    if not np.isfinite(k):
        zero = pd.Series(0.0, index=x.index)
        return Comp(zero, zero.copy())
    mu = weighted_mean(x, n)
    xhat = shrink(x, n, k, mu)
    qualified = n >= min_frac * k
    if qualified.sum() < 5:  # tiny group: fall back to everyone with data
        qualified = n > 0
    w = n.where(qualified, 0)
    return Comp(zscore(xhat, w, higher_is_better), reliability(n, k))


# ---------------------------------------------------------------- Blend
def blend(parts: dict[str, tuple[float, Comp | None]], renormalize=True) -> Comp:
    """R = Σ w_j z_j / sd(Σ w_j z_j); reliability = Σ w_j rel_j (weights summing to 1).
    Components that are None are dropped and the remaining weights rescaled to sum to 1
    (used when a spec input isn't available)."""
    parts = {k: v for k, v in parts.items() if v[1] is not None}
    total = sum(w for w, _ in parts.values())
    s = sum((w / total) * c.z.fillna(0) for w, c in parts.values())
    rel = sum((w / total) * c.rel.fillna(0) for w, c in parts.values())
    if renormalize:
        sd = s.std()
        if sd and np.isfinite(sd):
            s = s / sd
    return Comp(s, rel)


# ---------------------------------------------------------------- Scale
def scale(R: pd.Series) -> pd.Series:
    """Display rating 0-99: round(99·Φ(R)). Average = 50, +1 sd = 83."""
    R = pd.Series(R, dtype=float)
    return pd.Series(np.round(99 * norm.cdf(R.to_numpy())).astype(int), index=R.index)


# ---------------------------------------------------------------- Adj
@dataclass
class RidgeFit:
    """Per-player ridge coefficients, plays each player appears in, and the penalty
    expressed as an equivalent k (so reliability = n / (n + k) like everywhere else)."""
    coef: pd.Series
    n: pd.Series
    k: float

    def comp(self, ids, sign=1.0) -> Comp:
        return Comp(zscore(sign * self.coef.reindex(ids)), reliability(self.n.reindex(ids), self.k))


def player_design(lists: pd.Series, weights: pd.Series | None = None, sign=1.0,
                  players: list[str] | None = None):
    """Sparse indicator matrix: one column per player, one row per play.

    lists: per-play list of gsis_ids on the field. weights: optional per-play dict
    {gsis_id: indicator value} overriding the default ±1 (gap-weighted blocking).
    """
    if players is None:
        players = sorted({p for row in lists for p in (row if row is not None else [])})
    col = {p: i for i, p in enumerate(players)}
    rows, cols, vals = [], [], []
    for i, row in enumerate(lists):
        if row is None:
            continue
        wmap = weights.iloc[i] if weights is not None else None
        for p in row:
            j = col.get(p)
            if j is None:
                continue
            rows.append(i)
            cols.append(j)
            vals.append(sign * (wmap.get(p, 1.0) if wmap else 1.0))
    X = sp.csr_matrix((vals, (rows, cols)), shape=(len(lists), len(players)))
    return X, players


def plays_per_player(X) -> np.ndarray:
    """Number of plays (rows) each player column appears in."""
    return np.asarray((X != 0).sum(axis=0)).ravel()


def adj_logistic(X_players, covariates: np.ndarray, y, Cs=(0.0003, 0.001, 0.003, 0.01, 0.03, 0.1)):
    """Ridge-penalized logistic regression. λ (=1/C) chosen by 5-fold CV log loss.

    Returns (coefficients, C, equivalent k). sklearn minimizes C·Σ logloss + ½‖w‖², so a player
    on n plays has curvature ≈ C·n·p̄(1−p̄) against a penalty of 1: his coefficient keeps
    n / (n + k) of its data-driven size with k = 1 / (C·p̄(1−p̄)).
    """
    cov = (covariates - covariates.mean(0)) / (covariates.std(0) + 1e-9)
    X = sp.hstack([X_players, sp.csr_matrix(cov)]).tocsr()
    y = np.asarray(y, dtype=int)
    m = LogisticRegressionCV(Cs=list(Cs), cv=5, scoring="neg_log_loss",
                             max_iter=2000, solver="lbfgs")
    with warnings.catch_warnings():  # sklearn 1.9 API-transition notices
        warnings.simplefilter("ignore", FutureWarning)
        m.fit(X, y)
    C = float(m.C_[0])
    p = y.mean()
    return m.coef_[0][: X_players.shape[1]], C, 1.0 / (C * p * (1 - p))


def adj_linear(X_players, covariates: np.ndarray | None, y,
               alphas=(10, 30, 100, 300, 1000, 3000)):
    """Ridge-penalized linear regression (RAPM style). λ chosen by CV.

    Returns (coefficients, λ). With 0/1 player indicators, a player on n plays keeps
    n / (n + λ) of his coefficient, so λ is the equivalent k.
    """
    X = X_players
    if covariates is not None and covariates.size:
        cov = (covariates - covariates.mean(0)) / (covariates.std(0) + 1e-9)
        X = sp.hstack([X_players, sp.csr_matrix(cov)]).tocsr()
    m = RidgeCV(alphas=list(alphas))
    m.fit(X, np.asarray(y, dtype=float))
    return m.coef_[: X_players.shape[1]], float(m.alpha_)


# ---------------------------------------------------------------- physical model
def vmax_from_forty(forty: pd.Series, tau: float) -> pd.Series:
    """Spec sprint model d(t) = v_max·(t − τ(1 − e^(−t/τ))), solved for v_max with
    d(t_40) = 40 yd and a fixed τ (combine data has no 10-yd split to fit τ)."""
    t = forty.astype(float)
    return 40.0 / (t - tau * (1 - np.exp(-t / tau)))
