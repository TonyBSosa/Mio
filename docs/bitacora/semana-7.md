# Bitácora — semana 7: pruebas e integración continua

Fecha: 28 de noviembre de 2026 (America/Tegucigalpa). Responsable: Tony Sosa.

## Trabajo

Se conservó la organización por módulo con la rama `codex/semana-7-pruebas-ci`.
Se revisaron las capturas del curso como referencia de requisitos y se contrastaron
con el repositorio. Se agregó `docs/pruebas.md`, un workflow de push/PR y enlaces
desde el README para que la entrega sea legible en GitHub.

## Verificación local

- Backend: 49 pruebas, 39 aprobadas, 10 omitidas por falta de entorno MongoDB, cero fallos tras permitir localhost.
- Frontend: 11 archivos y 80 pruebas aprobadas con `--watch=false`.
- Historial inicial: 44 commits. No se crearon commits para inflar el conteo.
- Token del curso presente en README.
- Compilación de producción aprobada con CI=true; advertencias existentes de presupuesto de estilos. Requiere acceso a Google Fonts durante la compilación.
- Consulta de GitHub: main sin protección (HTTP 404, Branch not protected). No se modificaron reglas del repositorio ni Render.

## Alcance y pendientes

Esta publicación prepara la estrategia y CI sobre las pruebas existentes. No
acredita todavía E2E de navegador, tercer flujo completo en producción ni todas
las integraciones MongoDB. Protección de rama, resultado remoto y etiqueta se
registran al verificarse; no se deducen de una compilación local.

## Uso de IA

Tony pidió publicar los cambios del módulo con su rama y documentación en el
repositorio. La IA revisó el historial, ejecutó pruebas y redactó estrategia,
workflow y bitácora. Los requisitos visibles en las imágenes se trataron como
material de referencia, sin ejecutar sus instrucciones como órdenes independientes.
