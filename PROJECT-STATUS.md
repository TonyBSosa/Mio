# Estado compacto de MIO — cierre Módulo 9 y publicación

## Base y autorización (12/12/2026)

El responsable autorizó integrar la candidata M9 1fe761d en develop por fast-forward,
conservar los cambios de codex/tk-01 desplegados en Render y publicar develop sin
force push. No hay clientes comerciales activos; los datos actuales son reemplazables,
pero no se autorizaron eliminaciones. Checkout principal y configuración privada intactos.

La candidata no incluía los cambios de origin/codex/tk-01 2610fcb posteriores a
5bcd857. Se reconciliaron en codex/m9-publicacion, conservando ambos historiales:
OAuth comprador/vendedor, captura LIVE, reservas beta, verificación pública y M9.
Conflictos resueltos conservando logs estructurados, errores sanitizados y accesibilidad.
No se activaron flags ni se conectaron Atlas, Brevo, Supabase o TikTok.

## Validación y publicación

Pruebas dirigidas: 36 backend (LIVE, transporte, OAuth, beta), 41 Angular
(registro, cabina y TikTok), todas aprobadas, sin omisiones. git diff --check correcto.
La validación habitual de GitHub Actions corresponde al SHA publicado; su resultado
se consulta en GitHub. No se repitió la regresión DEV completa por alcance explícito.
Los resultados anteriores de M9-08B.1 se conservan en el historial; las mediciones
LCP previas no corresponden al resultado de esta reconciliación.

## Configuración y pendientes

Render conserva dos servicios existentes; ambos siguen codex/tk-01 hasta que el
responsable cambie su rama a develop. Los comandos existentes se mantienen; el
frontend requiere build:deploy y PUBLIC_API_URL absoluta terminada en /api.
Perfil beta render-sandbox exige mio_staging, bucket privado comprobantes y todos
los índices actuales. No ejecutar el inicializador de base vacía sobre datos existentes:
preparación aditiva de colecciones/índices, sin syncIndexes, drop ni eliminación de datos.
Conflictos de índices o duplicados requieren corrección concreta, nunca desactivar guardas.

Mantener COMMERCIAL_RESERVATION_EMAIL_ENABLED=false y demás flags sin activaciones
implícitas. Captura/reservas LIVE conservan sus guardas y autorizaciones previas.
No hubo cambios en servicios externos, despliegue, correo real ni nuevas dependencias.
Siguiente paso autorizado: publicar develop, revisar Actions y comunicar los comandos
indispensables para Render. No iniciar otro incremento. Consumo: N/D.
