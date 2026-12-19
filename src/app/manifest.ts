import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { createSocioAccessServices } from "../composition/socio-platform.factory";
import { SURFACE_COLORS } from "../modules/branding-domains/public-api";

export const dynamic = "force-dynamic";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const hdrs = await headers();
  const host = hdrs.get("x-forwarded-host") ?? hdrs.get("host") ?? "";

  let name = "Corporación G.S. S.A.C.";
  let themeColor = "#1d4ed8";
  let backgroundColor = "#f8fafc";
  let iconUrl = "/icons/default-512.png";

  try {
    const dbReady =
      (process.env.DATABASE_PLATFORM_ADMIN_URL && process.env.DATABASE_APP_URL) ||
      Boolean(process.env.LOCAL_PGLITE_DIR);
    if (dbReady) {
      const services = createSocioAccessServices();
      const tenant = await services.resolveTenant.execute(host);
      if (tenant && tenant.estado === "ACTIVO") {
        name = tenant.brand.nombrePanel;
        themeColor = tenant.brand.colorPrimario;
        backgroundColor = SURFACE_COLORS[tenant.brand.modo].bg;
        if (tenant.brand.iconoPwaUrl) iconUrl = tenant.brand.iconoPwaUrl;
        else if (tenant.brand.logoClaroUrl) iconUrl = tenant.brand.logoClaroUrl;
      }
    }
  } catch {
    // Fallback seguro si no hay BD en build estático
  }

  return {
    name,
    short_name: name.slice(0, 24),
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    theme_color: themeColor,
    background_color: backgroundColor,
    lang: "es-PE",
    icons: [
      { src: iconUrl, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: iconUrl, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: iconUrl, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
