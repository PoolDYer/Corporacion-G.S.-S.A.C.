import { getComposition } from "../composition";

export default function HomePage() {
  const { registeredModules, clock } = getComposition();

  return (
    <main style={{ maxWidth: 840, margin: "48px auto", padding: "0 20px" }}>
      <h1 style={{ marginBottom: 8 }}>Corporación G.S. S.A.C. — Plataforma Multi-Socio</h1>
      <p style={{ color: "var(--text-muted)", marginTop: 0 }}>
        Sprint 1 (Spec 000): Monolito Modular + Clean Architecture inicializado · Fecha Lima:{" "}
        <strong>{clock.todayLimaIso()}</strong>
      </p>
      <section
        style={{
          background: "var(--surface-card)",
          border: "1px solid var(--border-line)",
          borderRadius: "var(--radius-md)",
          padding: 20,
          marginTop: 24,
        }}
      >
        <h2 style={{ marginTop: 0, fontSize: 18 }}>Módulos registrados ({registeredModules.length})</h2>
        <ul style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 10, paddingLeft: 20 }}>
          {registeredModules.map((mod) => (
            <li key={mod}>
              <code>{mod}</code>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
