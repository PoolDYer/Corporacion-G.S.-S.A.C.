import {
  HexColor,
  InterestBps,
  TenantSlug,
  ValidationError,
  err,
  ok,
  type Result,
} from "../../../../shared-kernel";
import type { ProvisionSocioBundle } from "../entities/socio";
import type { IIdGenerator } from "../ports/platform-admin.ports";

export interface ProvisionSocioInput {
  readonly nombreComercial: string;
  readonly slug: string;
  readonly ownerName: string;
  readonly ownerEmail?: string;
  readonly baseDomain: string;
  readonly ownerPasswordHash: string;
  readonly platformAdminId: string;
  readonly maxColaboradores?: number | null;
}

const DEFAULT_PRIMARY = "#1d4ed8";
const DEFAULT_SECONDARY = "#0f172a";
const DEFAULT_ACCENT = "#0ea5e9";

/**
 * Factory de dominio que construye atómicamente el agregado inicial de un socio:
 * - Socio ACTIVO
 * - Marca blanca por defecto validada (WCAG AA)
 * - Subdominio verificado
 * - 2 áreas con catálogos vacíos: COMUN (CORP. G.S. S.A., 200 bps) y PROPIO (genérico)
 * - Usuario dueño inicial con contraseña temporal
 */
export class SocioProvisionerFactory {
  constructor(private readonly idGen: IIdGenerator) {}

  build(input: ProvisionSocioInput): Result<ProvisionSocioBundle, ValidationError> {
    const nombreComercial = input.nombreComercial.trim();
    if (nombreComercial.length < 2 || nombreComercial.length > 120) {
      return err(new ValidationError("El nombre comercial debe tener entre 2 y 120 caracteres."));
    }

    const ownerName = input.ownerName.trim();
    if (ownerName.length < 2 || ownerName.length > 120) {
      return err(new ValidationError("El nombre del socio dueño debe tener entre 2 y 120 caracteres."));
    }

    const slugResult = TenantSlug.create(input.slug);
    if (!slugResult.ok) return slugResult;

    const primaryHex = HexColor.create(DEFAULT_PRIMARY);
    if (!primaryHex.ok) return primaryHex;

    const baseDomain = input.baseDomain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0] ?? "";
    if (!baseDomain) {
      return err(new ValidationError("El dominio base de la plataforma es obligatorio."));
    }

    const ownerEmail = (input.ownerEmail?.trim().toLowerCase() || `dueno@${slugResult.value.value}`);
    if (!ownerEmail.includes("@") || ownerEmail.length > 160) {
      return err(new ValidationError("El correo interno del socio dueño no es válido."));
    }

    const maxColaboradores = input.maxColaboradores ?? null;
    if (maxColaboradores !== null && (!Number.isInteger(maxColaboradores) || maxColaboradores < 0)) {
      return err(new ValidationError("maxColaboradores debe ser un entero mayor o igual a cero o null."));
    }

    return ok({
      socioId: this.idGen.nextUuid(),
      nombreComercial,
      slug: slugResult.value.value,
      maxColaboradores,
      brand: {
        nombrePanel: nombreComercial,
        colorPrimario: primaryHex.value.value,
        colorSecundario: DEFAULT_SECONDARY,
        colorAcento: DEFAULT_ACCENT,
        tipografia: "system-ui",
        modo: "light",
      },
      primaryDomain: {
        id: this.idGen.nextUuid(),
        host: `${slugResult.value.value}.${baseDomain}`,
        tipo: "SUBDOMINIO",
        verificado: true,
      },
      areas: [
        {
          id: this.idGen.nextUuid(),
          tipo: "COMUN",
          motor: "COMERCIALIZADORA",
          nombreVisible: "Negocio Común",
          proveedorDefecto: "CORP. G.S. S.A.",
          interesCreditoBps: InterestBps.defaultCommonBusiness().value,
          monedaBase: "PEN",
        },
        {
          id: this.idGen.nextUuid(),
          tipo: "PROPIO",
          motor: "GENERICO",
          nombreVisible: "Negocio Propio",
          proveedorDefecto: "",
          interesCreditoBps: 0,
          monedaBase: "PEN",
        },
      ],
      ownerUser: {
        id: this.idGen.nextUuid(),
        name: ownerName,
        email: ownerEmail,
        passwordHash: input.ownerPasswordHash,
      },
      eventId: this.idGen.nextUuid(),
      platformAdminId: input.platformAdminId,
    });
  }
}
