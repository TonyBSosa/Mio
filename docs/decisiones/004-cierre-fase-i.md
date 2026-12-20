# ADR 004 — conservar el modelo y distinguir evidencia de operación

Fecha: 19/12/2026. Estado: decisiones de alcance confirmadas por el responsable;
documentación preparada localmente, sin publicación. Base `1602ee7`.

## Contexto

El docente aceptó una base no relacional. El mínimo académico de 20 entidades
permanece separado de esa aceptación. MIO ya mantiene agregados y referencias
con reglas en servicios, transacciones e índices; separar embebidos por una cuota
introduciría cambios de dominio sin necesidad comercial acreditada.

## Decisiones aceptadas

1. Conservar MongoDB/Mongoose y el modelo actual; cancelar C3/C4 de nuevas
   colecciones. Justificar 14 entidades de negocio, tres auxiliares y cinco AUTH,
   sin reclasificar autenticación o subdocumentos para completar el mínimo.
2. Exportar metadatos y conteos reales del DEV, con origen/fecha/hash y límites de
   lecturas secuenciales. No presentar relaciones lógicas como FKs impuestas por Mongo.
3. Proteger tres bitácoras mediante ODM ante el defecto reproducido en C5. El cierre
   administrativo pendiente→terminal conserva CAS y no reescribe hechos originales.
   No atribuir resistencia frente a un operador Mongo ni auditoría financiera total.
4. Mantener separadas las banderas y autorizaciones. Un rol persistente, login OAuth,
   handle, botón visible o demo SIMULATED no concede otra capacidad.
5. Comprobar formato 2 con el empaquetador existente y herramientas reales sobre
   fixtures desechables. No agregar una función comercial o un restaurador operativo
   general; no procesar paquetes reales durante C6.
6. Describir cliente como segmento objetivo, sin cliente formal acreditado, según
   confirmación del titular. Autor Tony Sosa según visión y backend/package.json.

## Alternativas descartadas o pendientes

- Migración relacional o colecciones artificiales: rechazadas por el responsable.
- Separación de embebidos por cuota: rechazada; su identidad/ciclo de vida forman
  parte del agregado documentado en MODELO-DATOS-ACTUAL.md.
- Nuevos proveedores, pagos, capas o rediseño: fuera del alcance del cierre documental.
- Restaurador operativo formato 2: pendiente de alcance/diseño explícito. El harness
  sin argumentos no debe convertirse en un bypass de las guardas reales.
- HTML final, despliegue, etiqueta y pruebas externas: requieren etapas/autorizaciones
  correspondientes; preparar contenido no equivale a publicarlo.

## Consecuencias y evidencia

Se preserva estabilidad y se hace visible el déficit académico: **mínimo 20 NO
ACREDITADO**. C5 prueba seis flujos HTTP en DEV; C6 aporta navegación de lectura
por rol, ocho capturas ficticias y recuperación sintética formato 2. No se acreditan
seis E2E productivos, correo recibido, PWA física o sincronización remota.

Ver [matriz](../M10-MATRIZ-CUMPLIMIENTO.md), [modelo](../MODELO-DATOS-ACTUAL.md),
[C5](../M10-C5-VERIFICACION.md), [restauración](../RESPALDOS-RESTAURACION.md) y
[C6](../M10-C6-DOCUMENTACION.md). Las decisiones comerciales opcionales no se inician
por inferencia. El responsable conserva la revisión y sustentación del trabajo.
