export default function Footer({ lines }) {
  return (
    <footer className="foot">
      <div className="wrap">
        {lines.filter(Boolean).map((t, i) => (
          <p key={i}>{t}</p>
        ))}
      </div>
    </footer>
  );
}
