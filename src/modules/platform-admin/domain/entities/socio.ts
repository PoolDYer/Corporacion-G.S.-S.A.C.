export type SocioStatus = "ACTIVO" | "SUSPENDIDO";

export type SocioEventAction =
  | "CREADO"
  | "SUSPENDIDO"
  | "REACTIVADO"
  | "PASSWORD_RESET"
  | "DOMINIO_ACTUALIZADO";

export interface SocioSummary {
  readonly id: string;
  readonly nombreComercial: string;
  readonly slug: string;
  readonly estado: SocioStatus;
  readonly maxColaboradores: number | null;
  readonly suspendidoEn: string | null;
  readonly motivoSuspension: string | null;
  readonly primaryHost: string;
  readonly ownerEmail: string;
  readonly ownerName: string;
  readonly createdAt: string;
}

export interface SocioEventRecord {
  readonly id: string;
  readonly socioId: string;
  readonly platformAdminId: string;
  readonly accion: SocioEventAction;
  readonly motivo: string;
  readonly createdAt: string;
}

export interface ProvisionedAreaSpec {
  readonly id: string;
  readonly tipo: "COMUN" | "PROPIO";
  readonly motor: "COMERCIALIZADORA" | "GENERICO";
  readonly nombreVisible: string;
  readonly proveedorDefecto: string;
  readonly interesCreditoBps: number;
  readonly monedaBase: "PEN";
}

export interface ProvisionSocioBundle {
  readonly socioId: string;
  readonly nombreComercial: string;
  readonly slug: string;
  readonly maxColaboradores: number | null;
  readonly brand: {
    readonly nombrePanel: string;
    readonly colorPrimario: string;
    readonly colorSecundario: string;
    readonly colorAcento: string;
    readonly tipografia: string;
    readonly modo: "light" | "dark";
  };
  readonly primaryDomain: {
    readonly id: string;
    readonly host: string;
    readonly tipo: "SUBDOMINIO";
    readonly verificado: true;
  };
  readonly areas: readonly [ProvisionedAreaSpec, ProvisionedAreaSpec];
  readonly ownerUser: {
    readonly id: string;
    readonly name: string;
    readonly email: string;
    readonly passwordHash: string;
  };
  readonly eventId: string;
  readonly platformAdminId: string;
}

export interface PlatformAdminUser {
  readonly id: string;
  readonly name: string;
  readonly email: string;
  readonly active: boolean;
}
