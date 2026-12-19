import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";
import { headers } from "next/headers";
import type { ReactNode } from "react";
import { createSocioAccessServices } from "../composition/socio-platform.factory";
import { PwaServiceWorkerRegistrar } from "../modules/branding-domains/interface/components/PwaRegistrar";
import { buildBrandCssVariables } from "../modules/branding-domains/public-api";
import { MotionProvider } from "./components/MotionProvider";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  weight: ["500", "600", "700", "800"],
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  weight: ["400", "500", "600"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Corporación G.S. S.A.C. — Plataforma Multi-Socio",
  description:
    "Plataforma empresarial multi-tenant de marca blanca para gestión de inventario, caja, presupuestos y ganancias.",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Corporación G.S.",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  let dynamicCss: string | null = null;
  let themeColor = "#1d4ed8";
  let colorMode: "light" | "dark" = "light";

  try {
    const dbReady =
      (process.env.DATABASE_PLATFORM_ADMIN_URL && process.env.DATABASE_APP_URL) ||
      Boolean(process.env.LOCAL_PGLITE_DIR);

    if (dbReady) {
      const hdrs = await headers();
      const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "";
      const services = createSocioAccessServices();
      const tenant = await services.resolveTenant.execute(host);
      if (tenant && tenant.estado === "ACTIVO") {
        dynamicCss = buildBrandCssVariables(tenant.brand);
        themeColor = tenant.brand.colorPrimario;
        colorMode = tenant.brand.modo;
      }
    }
  } catch {
    // Fallback a tokens base en build estático
  }

  return (
    <html
      lang="es-PE"
      data-theme={colorMode}
      className={`${inter.variable} ${jakarta.variable} ${jetbrains.variable}`}
    >
      <head>
        <meta name="theme-color" content={themeColor} />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/default-180.png" />
        {dynamicCss && <style id="gs-dynamic-brand">{dynamicCss}</style>}
      </head>
      <body>
        <a href="#main-content" className="gs-skip-link">
          Saltar al contenido principal
        </a>
        <MotionProvider>
          <PwaServiceWorkerRegistrar />
          {children}
        </MotionProvider>
      </body>
    </html>
  );
}
