import { z } from "zod";

export const platformLoginSchema = z.object({
  email: z.string().trim().email("Correo inválido"),
  password: z.string().min(1, "Ingrese su contraseña"),
});

export const createSocioSchema = z.object({
  nombreComercial: z.string().trim().min(2).max(120),
  slug: z.string().trim().min(3).max(50),
  ownerName: z.string().trim().min(2).max(120),
  ownerEmail: z.string().trim().optional(),
  maxColaboradores: z.number().int().min(0).nullable().optional(),
});

export const suspendSocioSchema = z.object({
  motivo: z.string().trim().min(3, "Ingrese un motivo (mín. 3 caracteres)").max(300),
});

export const reactivateSocioSchema = z.object({
  motivo: z.string().trim().max(300).optional(),
});
