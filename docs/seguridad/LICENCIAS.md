# Licencias de dependencias

Inventario: dependency-licenses.json (810 entradas de ambos lockfiles, incluidas dependencias de desarrollo y variantes opcionales). Los manifiestos y lockfiles no se modificaron. Las dependencias se distribuyen mediante npm ci, no mediante node_modules versionado.

Se conservaron los avisos Tokio 0.2.2 y ws. Se añadieron textos de sharp, su paquete binario Windows/libvips, busboy, streamsearch y xmlhttprequest-ssl. Los tres últimos carecen de campo license en el lockfile; su texto LICENSE concede permiso tipo MIT.

Sharp/libvips declara Apache-2.0/LGPL-3.0-or-later según variante: conservar avisos y cumplir condiciones de cada binario si se redistribuye. Esta candidata no versiona binarios de dependencias. La licencia MIT de Tokio no concede derechos sobre servicios externos.

caniuse-lite 1.0.30001797: CC-BY-4.0, proyecto Browserslist, https://github.com/browserslist/caniuse-lite. Texto conservado en backend/licenses/caniuse-lite-LICENSE; solo se retiró un espacio final de línea, sin cambiar el contenido de la licencia.

spdx-exceptions 2.5.0: CC-BY-3.0, Linux Foundation y contribuidores (datos SPDX); empaquetado por Kyle Mitchell, https://github.com/kemitchell/spdx-exceptions.json. Aviso original conservado en backend/licenses/spdx-exceptions-README.md, sin modificaciones.

Referencias POC comprimidas excluidas: sus manifiestos no acreditan licencia ni derechos de redistribución. El código consolidado de MIO permanece; los paquetes de referencia no son dependencias de ejecución. La autoría y derechos de recursos heredados y skills de terceros de origin/main no quedan acreditados por este inventario npm; requieren validación del titular antes de una distribución pública o relicenciamiento.

## Cierre de skills y gráficos

Se retiran del árbol las tres skills sin licencia local acreditada: design-taste-frontend, frontend-ui-engineering y web-design-guidelines. Sus 1.633 archivos permanecen locales, ignorados y sin cambios. Sus entradas de skills-lock.json se omiten para no ofrecerlas como parte de la distribución; el lock original se conserva localmente. Las dos skills restantes conservan LICENSE Apache-2.0 y NOTICE existente. Todos los avisos backend/licenses permanecen intactos. Ver RECURSOS-GRAFICOS-PENDIENTES.md para las cuatro imágenes/icono pendientes y la limitación de derechos heredados en el historial. No se declara resuelta la redistribución.
