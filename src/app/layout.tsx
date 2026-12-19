import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Corporación G.S. S.A.C. — Plataforma Multi-Socio",
  description: "Plataforma multi-tenant de marca blanca para gestión de inventario, caja, presupuestos y ganancias.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-PE">
      <body>{children}</body>
    </html>
  );
}
