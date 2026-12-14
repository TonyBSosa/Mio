# Estado compacto de MIO — Comercio Visual Public

## Base e integración final

Rama integration/ux-ui-04-public, base origin/develop 30a8be9, integración previa 7dad230. Cierre 04C.5 integrado por cherry-picks auditados: código 38432cf (origen 7c7d9ab), documentación b48a88d (origen 17984f2). Sin conflictos, ramas originales preservadas. Diseño Comercio Visual, Newsreader/DM Sans/IBM Plex Mono, privacidad A y tiendas pública conservados; cliente/inicio privada. Sin B ni 04D.

## Validación previa

npm run dev:test aprobado sobre b48a88d: 174 backend unitarias, 89 wrappers Mongo, 167 internas de reservas, 28 credenciales/recuperación/verificación, 272 Angular; sin fallos ni omitidas. Build aprobado con 11 avisos CSS aceptados, límites intactos. Smoke general 8/8, vitrina 13/13: proveedores simulados y Mongo aislado. Navegador: 77 comprobaciones responsive, siete anchos sin overflow de documento; guardas, sesiones sintéticas comprador/vendedor y DM Sans privada revisadas. PWA 62 hashes verificados y API sin caché.

## Publicación controlada en curso

Producción previa: frontend/backend 9045e40, develop, Auto-Deploy Off. Servicios/variables/secretos/base se mantienen. Sin cambios de modelos/índices/configuración/lockfiles frente al SHA desplegado ni migraciones. Base efectiva mio_staging; no usar ejemplos históricos de PUBLICACION.md. Salud previa 200. Rollback preparado en [COMERCIO-VISUAL-PUBLIC.md](docs/COMERCIO-VISUAL-PUBLIC.md); evidencias docs/integracion/comercio-visual-public. Publicación no completada hasta verificar Actions y ambos servicios Live en el SHA definitivo.

## Pendientes autorizados

Completar GitHub/Render, smoke público de solo lectura, release y cierre. No tocar main ni ampliar funciones. Once avisos CSS: catalogo 11.66, dashboard 11.96, usuarios 11.95 kB; error 12 kB. Pendientes lectores de pantalla, dispositivos físicos y CWV de campo, sin declaración WCAG completa. Métricas locales anteriores no acreditan campo ni candidato 04C.5. DEV propio activo; demás worktrees intactos. Consumo real: N/D.
