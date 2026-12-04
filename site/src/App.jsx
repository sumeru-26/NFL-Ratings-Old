import { useEffect } from "react";
import { Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { IndexContext, useRatingsFile } from "./lib/data.js";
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

export default function App() {
  const { data: index, error } = useRatingsFile("index");

  if (error) {
    return (
      <main className="wrap">
        <p className="error">
          Couldn't load ratings/index.json. Run <code>python site/build_data.py</code> to generate the data, then reload.
        </p>
      </main>
    );
  }
  if (!index) return null;

  return (
    <IndexContext.Provider value={index}>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<><TopBar current={null} /><Home /></>} />
        <Route path="/position/:pos" element={<PositionRoute />} />
        <Route path="/method" element={<Method />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </IndexContext.Provider>
  );
}
