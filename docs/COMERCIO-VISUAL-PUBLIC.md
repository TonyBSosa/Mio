# Comercio Visual Public — cierre y publicación controlada

## Integración y alcance

Rama `integration/ux-ui-04-public`, base develop `30a8be9`, integración previa `7dad230`. Cherry-picks auditados sin conflictos: `7c7d9ab` → `38432cf` y `17984f2` → `b48a88d`. Ramas originales intactas. El código coincide con el cierre 04C.5 de Antigravity; no se optimizó CSS adicional ni se cambiaron presupuestos.

Se preservan [contratos y archivos compartidos](INTEGRACION-UX-UI-04-PUBLIC.md), [alcance A](TIENDAS-PUBLICAS-A.md) y [auditoría](AUDITORIA-TIENDAS-PUBLICAS-04C3.md). `/tiendas` pública reutiliza template/CSS de exploración; `/cliente/inicio` protegida. DTO sanitizados, operaciones autorizadas y retorno seguro de login conservados. Sin B, 04D ni funcionalidades nuevas.

## Validación local de b48a88d

Evidencias en [regresion.json](integracion/comercio-visual-public/regresion.json).

| Comprobación | Resultado |
|---|---|
| dev:test backend unitario | 174 aprobadas |
| Wrappers Mongo aislado | 89 aprobadas |
| Reservas internas transaccionales | 167 aprobadas, separadas del conteo de wrappers |
| Credenciales/recuperación/verificación Mongo | 28 aprobadas |
| Angular completo | 272 aprobadas, 39 archivos |
| Build de producción incluido en dev:test | Aprobado, 11 avisos CSS |
| dev:smoke | 8/8 |
| dev:smoke:vitrina | 13/13 |
| Responsive navegador real | 77 comprobaciones, 7 anchos, sin overflow horizontal de documento |
| PWA local | 62 hashes SHA-1 verificados, API sin caché/dataGroups |

Sin fallos ni omitidas. Runners cubren privacidad/seguridad, cuentas/roles, tiendas inactivas/ocultas, productos ocultos LIVE, aislamiento de compradores, autenticación, reservas, pedidos, comprobantes, URLs directas y retorno de login. Mongo real local con propiedad verificada; proveedores simulados. Solo se preparó un LIVE sintético convencional necesario para el smoke general; vitrina lo cerró por el flujo existente. No se usaron proveedores/datos de producción.

Navegador: bienvenida, tiendas, vitrina, login, legales y 404; comprador entra en cliente/inicio; visitante llega a login; vendedor a dashboard. Dashboard/productos/pedidos conservan DM Sans operativa. Skip-link visible por teclado (opacity 1, top 46px); un main en exploración pública. Capturas de datos sintéticos y responsive.json conservados. Persisten títulos heredados privados y limitaciones de foco documentadas previamente; no se declara WCAG completo.

## Compatibilidad y puerta de publicación

Producción observada antes del push: ambos servicios en `9045e40df2e3893c3bf7c43f6cb20d78aff2c9c1`, rama develop, Auto-Deploy **Off**, verificado en panel Render.

- Web: https://mio-web.onrender.com, servicio `srv-dbjc29fb9u1s73djso60`, deploy `dep-dcf07rnf3r2c73f9ev80`.
- API: https://mio-api-ahq2.onrender.com, servicio `srv-dbjbr1p42hec73cilof0`, deploy `dep-dcf0e9vf3r2c73fa4adg`.

PUBLIC_API_URL comprobada en panel: API anterior + `/api`. Salud y role-policy previas 200; multirrol apagado. No hay diferencias de modelos, índices, configuración de arranque, lockfiles ni backend/server.js frente al SHA desplegado. No se requieren variables nuevas, migraciones ni inicialización. Se mantienen variables/secretos/JWT/servicios existentes.

Código efectivo: perfil render-sandbox, base **mio_staging**, bucket comprobantes; no aplicar ejemplos históricos mio_prod_v2 de PUBLICACION.md. Guardas de arranque sin cambios validan host/base, réplica e índices antes de escuchar, con autoIndex/autoCreate apagados. Salud vigente y ausencia de cambios en esas guardas acreditan compatibilidad; no se consultaron documentos directamente en Mongo de producción.

No se empaquetan .local/.env/bases/accesos DEV: Render compila frontend y arranca backend desde sus directorios existentes. Tests/documentos no ejecutan semillas al arrancar. Sin cambios de build/arranque/variables.

Antes de publicar: reconfirmar origin/develop, publicar candidata y esperar Actions; integrar explícitamente en develop sin tocar main; esperar Actions del SHA definitivo; desplegar manualmente ese SHA en ambos servicios. Registrar IDs y smoke público. No declarar publicación hasta observar ambos Live y comprobaciones satisfactorias.

## Rollback preparado

1. Fallo crítico previo: no desplegar. Auto-Deploy permanece Off.
2. Regresión crítica: Deploys del servicio afectado → deploy previo **9045e40** indicado arriba → Rollback. Restaurar ambos si la incompatibilidad cruza frontend/API. Alternativa: Manual Deploy → Deploy a specific commit → SHA completo anterior.
3. No restaurar/borrar DB ni regenerar JWT/secretos/flags: no hay migraciones. Un login OAuth interrumpido se reinicia sin duplicar cuentas/solicitudes. Verificar salud, bienvenida, autenticación y navegación tras rollback.
4. Retirada de develop mediante revert explícito en rama correctiva, validación y publicación; nunca force-push/reset compartido. Revertir backend recuperaría también la privacidad anterior: registrar ese compromiso y mantener A cuando la regresión sea exclusivamente visual.
5. PWA: verificar actualización/recarga y manifest recuperado; una pestaña con shell antiguo no acredita rollback.

## Deuda y límites

Once avisos CSS aceptados, 8 kB aviso/12 kB error intactos. Catalogo 11.66 kB, dashboard 11.96 kB, usuarios 11.95 kB. Sin optimización adicional.

Pendientes: lectores de pantalla reales, dispositivos físicos y CWV de campo p75 en Render/red móvil. No se declara WCAG completo ni métricas de campo aprobadas. Métricas locales previas corresponden a 8c07a7d y no se atribuyen a 04C.5. Producción se prueba en solo lectura, sin crear cuentas/apartados/pedidos/comprobantes/correos reales. La continuidad transaccional se acredita en DEV; no se suplantan usuarios reales.

Consumo real de tokens/cache/llamadas/tiempo de localización: N/D.
