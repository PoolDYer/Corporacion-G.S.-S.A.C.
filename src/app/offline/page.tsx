export default function OfflinePage() {
  return (
    <main style={{ maxWidth: 460, margin: "80px auto", padding: 24, textAlign: "center" }}>
      <h1>Sin conexión a Internet</h1>
      <p style={{ color: "var(--text-muted)" }}>
        Por seguridad contable e integridad de stock y caja, las operaciones financieras requieren conexión activa.
        Reconéctate y vuelve a intentar.
      </p>
    </main>
  );
}
