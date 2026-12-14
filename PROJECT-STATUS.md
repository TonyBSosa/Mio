# Estado compacto de MIO — Comercio Visual Public

## Entrega y producción

Código final 04C.5 integrado en integration/ux-ui-04-public: 38432cf y b48a88d, desde 7dad230/base develop 30a8be9. Candidato publicado **35f0981**; develop actualizado por avance rápido, main y ramas originales intactos. Diseño aprobado y privacidad A preservados; tiendas pública y cliente/inicio privada. Sin B, 04D ni funcionalidades nuevas.

Actions aprobadas de candidata 49282856262 y develop 49283118631. Frontend y backend Render observados Live en el mismo 35f0981, despliegues manuales: web dep-dcftr8nf3r2c73a33qu0, API dep-dcftqr8m7kps73fjnf1g. Auto-Deploy Off. Sin cambios de variables/secretos/JWT/DB/modelos/índices ni migraciones. Base efectiva mio_staging conservada. Rollback 9045e40 preparado y no aplicado. El cierre documental posterior no cambia el código desplegado; release comercio-visual-public identifica 35f0981.

## Validación

Dev:test: 174 backend unitarias, 89 wrappers Mongo, 167 internas de reservas, 28 credenciales/recuperación/verificación y 272 Angular, sin fallos/omitidas. Build aprobado, 11 avisos CSS aceptados y presupuestos intactos. Smoke general 8/8, vitrina 13/13 con Mongo aislado/proveedores simulados. Navegador: 77 comprobaciones responsive en siete anchos, sin overflow de documento; sesiones sintéticas comprador/vendedor y DM Sans operativa revisadas.

Producción: salud 200, rutas protegidas 401, rewrites estáticos, 62 hashes PWA correctos/API sin caché, fuentes externas y hero cargados. Se aplicaron exactamente las 26 reglas ya versionadas en render.yaml para corregir divergencia heredada: CSP, anti-iframe, referrer, HSTS/nosniff, caché del worker y noindex privado. Cabeceras observadas después de guardar; código y servicios sin cambios.

## Límites y siguiente jornada

GET catálogo/explorar aplica expiraciones automáticas existentes: la navegación inicial pasó por esos flujos, sin operaciones comerciales explícitas. La revisión automática rechazó repetirlos en el smoke HTTP; consultas adicionales detenidas y decisión solicitada al responsable. No se certifica ausencia total de efectos automáticos previos. Smoke posterior restringido a recursos/salud/guardas sin ese efecto. Sin login ni escrituras de usuarios reales; continuidad comercial acreditada en DEV y por compatibilidad de JWT/esquemas.

Pendientes: activación/control runtime del worker en producción, lectores de pantalla, dispositivos físicos y CWV de campo. Sin declaración WCAG/CWV completa. Once avisos CSS: catalogo 11.66, dashboard 11.96, usuarios 11.95 kB; error 12 kB. No optimizar esta jornada. Mantener alcance cerrado.

Informe y rollback: [COMERCIO-VISUAL-PUBLIC.md](docs/COMERCIO-VISUAL-PUBLIC.md). Evidencias docs/integracion/comercio-visual-public. DEV propio disponible en 127.0.0.1:4207, demo expirada/flags experimentales Off; worktrees ajenos preservados. Commit documental: obtener con git log -1. Consumo real N/D.
