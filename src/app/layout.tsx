import type { Metadata } from "next";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { createSocioAccessServices } from "../composition/socio-platform.factory";
import { PwaServiceWorkerRegistrar } from "../modules/branding-domains/interface/components/PwaRegistrar";
import { buildBrandCssVariables } from "../modules/branding-domains/public-api";
import "./globals.css";

export const metadata: Metadata = {
  title: "Corporación G.S. S.A.C. — Plataforma Multi-Socio",
  description: "Plataforma multi-tenant de marca blanca para gestión de inventario, caja, presupuestos y ganancias.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Corporación G.S.",
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  let dynamicCss: string | null = null;
  let themeColor = "#1d4ed8";

  try {
    if (process.env.DATABASE_PLATFORM_ADMIN_URL && process.env.DATABASE_APP_URL) {
      const hdrs = await headers();
      const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "";
      const services = createSocioAccessServices();
      const tenant = await services.resolveTenant.execute(host);
      if (tenant && tenant.estado === "ACTIVO") {
        dynamicCss = buildBrandCssVariables(tenant.brand);
        themeColor = tenant.brand.colorPrimario;
      }
    }
  } catch {
    // Fallback a variables CSS base en build estático
  }

  return (
    <html lang="es-PE">
      <head>
        <meta name="theme-color" content={themeColor} />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/default-180.png" />
        {dynamicCss && <style>{dynamicCss}</style>}
      </head>
      <body>
        <PwaServiceWorkerRegistrar />
        {children}
      </body>
    </html>
  );
}
