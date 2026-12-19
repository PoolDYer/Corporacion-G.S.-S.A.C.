# Spec 002 — Identidad, Acceso por Host, Rate Limit y Permisos por Módulo

- **Sprint:** Sprint 3 (Fase 3 + Fase 4)
- **Módulo:** `identity-access`
- **Requisitos:** `RF-010` a `RF-016`, `RNF-003`, `RNF-004`, `RNF-005`
- **Historias:** `HU-006`, `HU-007`, `HU-008`

## Criterios de aceptación
1. Login valida `Host → socio_id`, `socio.estado === 'ACTIVO'`, `usuario.active === true`, contraseña `scrypt` y bloquea tras 10 intentos fallidos en 15 minutos (`HTTP 429`).
2. Usuarios con `must_change_password = true` son bloqueados en rutas de negocio (`403`) hasta completar el cambio de contraseña.
3. `SOCIO_OWNER` puede crear, desactivar y asignar permisos granulares por `(area_tipo, modulo)` a sus colaboradores respetando `max_colaboradores` si está configurado.
4. `ModulePermissionPolicy` concede acceso total al `SOCIO_OWNER` y evalúa lectura/escritura granular para `SOCIO_COLLABORATOR`.
