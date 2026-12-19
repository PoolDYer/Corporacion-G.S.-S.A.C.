export default function SuspendedPage() {
  return (
    <main style={{ maxWidth: 480, margin: "80px auto", padding: 24, textAlign: "center" }}>
      <h1>Servicio temporalmente suspendido</h1>
      <p style={{ color: "var(--text-muted)" }}>
        Este espacio ha sido desactivado temporalmente por el administrador de la plataforma.
        Todos sus datos permanecen resguardados; comuníquese con soporte para reactivarlo.
      </p>
    </main>
  );
}
