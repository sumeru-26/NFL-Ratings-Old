import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate, useParams } from "react-router-dom";
import { IndexContext, SeasonContext, useRatingsFile } from "./lib/data.js";
import TopBar from "./components/TopBar.jsx";
import Home from "./pages/Home.jsx";
import Position from "./pages/Position.jsx";
import Method from "./pages/Method.jsx";

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function PositionRoute() {
  const { pos = "" } = useParams();
  // key resets page-local state (expanded charts, tooltip) when switching positions
  return <Position key={pos.toUpperCase()} pos={pos.toUpperCase()} />;
}

/**
 * Selected season. Seeded from ?season= in the URL (when valid), otherwise kept as is, so it
 * survives navigation between pages. Changing it writes ?season= (omitted for the default).
 */
function useSeasonState(index) {
  const location = useLocation();
  const navigate = useNavigate();
  const [season, setSeasonState] = useState(null);

  useEffect(() => {
    if (!index) return;
    const s = Number(new URLSearchParams(location.search).get("season"));
    if (index.seasons.includes(s)) setSeasonState(s);
    else setSeasonState((prev) => prev ?? index.default_season);
  }, [index, location.search]);

  const setSeason = useCallback(
    (s) => {
      setSeasonState(s);
      const q = new URLSearchParams(location.search);
      if (s === index.default_season) q.delete("season");
      else q.set("season", String(s));
      const qs = q.toString();
      navigate({ pathname: location.pathname, search: qs ? `?${qs}` : "" }, { replace: true });
    },
    [index, location.pathname, location.search, navigate]
  );

  return useMemo(
    () =>
      index && season
        ? { season, setSeason, seasons: index.seasons, defaultSeason: index.default_season }
        : null,
    [index, season, setSeason]
  );
}

export default function App() {
  const { data: index, error } = useRatingsFile("index");
  const seasonCtx = useSeasonState(index);

  if (error) {
    return (
      <main className="wrap">
        <p className="error">
          Couldn't load ratings/index.json. Run <code>python site/build_data.py</code> to generate the data, then reload.
        </p>
      </main>
    );
  }
  if (!index || !seasonCtx) return null;

  return (
    <IndexContext.Provider value={index}>
      <SeasonContext.Provider value={seasonCtx}>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<><TopBar current={null} /><Home /></>} />
          <Route path="/position/:pos" element={<PositionRoute />} />
          <Route path="/method" element={<Method />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </SeasonContext.Provider>
    </IndexContext.Provider>
  );
}
