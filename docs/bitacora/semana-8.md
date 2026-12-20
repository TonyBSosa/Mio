# Bitácora — semana 8: app protegida

> Antecedente conservado en M10. El export original está en
> [db-export-semana-8.json](../evidencias/db-export-semana-8.json).
> Modelo vigente: [MODELO-DATOS-ACTUAL.md](../MODELO-DATOS-ACTUAL.md).

Fecha: 4 de diciembre de 2026 (America/Tegucigalpa). Responsable: Tony Sosa.

## Alcance

Se contrastaron las capturas del módulo 8 con el código real de MIO en el worktree de saneamiento, sobre HEAD `773e9715c709a26117ddaa7e38a6a9b7c2059d0d` y cambios locales previos. Se preparó [la revisión de seguridad](../seguridad.md), con las cinco amenazas, entradas relevantes, evidencia de búsqueda y comprobantes, política de privacidad y límites de verificación.

El titular excluyó expresamente la pantalla administrativa de auditoría. Se conservaron los registros internos. La excepción puede afectar el criterio académico que exige una pantalla; no se declara ese requisito como cumplido. No se agregaron funciones, colecciones o commits para satisfacer cuotas sin necesidad de negocio.

## Resultados

- Pruebas de imagen y Storage simulado: 2 aprobadas, cero fallos y cero omitidas.
- Auditoría de lockfiles backend: 0 críticas, 1 alta y 2 moderadas.
- Auditoría de lockfiles frontend: 4 críticas, 24 altas, 16 moderadas y 2 bajas.
- Evidencia de búsqueda: `q`, `categoria`, `pagina`, validación y paginación en servidor.
- Evidencia de comprobantes: propiedad, 5 MB, tipo real, recodificación, clave interna, bucket privado y enlace firmado de 60 segundos.
- Token de propiedad existente en README; no se comprobó su presencia en la app publicada.

## Pendientes de cierre

Resolver las vulnerabilidades críticas mediante un cambio de dependencias explícitamente autorizado; configurar y probar cabeceras globales y de hosting; completar responsable/contacto y reconciliar la política de privacidad con las capacidades actuales. No se realizaron cambios funcionales en esta revisión.

Falta validar flujos integrales, regresión correspondiente a futuros cambios, estado de CI del SHA entregado y despliegue público HTTPS. No se afirma que funciones locales estén publicadas. El titular autorizó posteriormente publicar esta documentación y la etiqueta `semana-8`. La publicación documental no acredita cierre de pendientes ni despliegue. Se utiliza una rama independiente, sin merge a main ni develop.

## Uso de IA y aislamiento

La IA inspeccionó código y documentación pertinentes, ejecutó dos pruebas existentes con datos sintéticos y consultó avisos de los lockfiles sin instalar paquetes. Las capturas se trataron como material de referencia. Se conservaron los cambios ajenos del worktree y no se tocaron producción, proveedores reales, bases, fixtures ni configuración privada. No se arrancaron servicios.

Consumo real: tokens entrada/salida/cache, llamadas, archivos abiertos y tiempo de localización N/D.

## Publicación documental

Versión: [semana-8](https://github.com/TonyBSosa/Mio/releases/tag/semana-8), rama `codex/semana-8-seguridad`. El commit incluye únicamente README, estado compacto y los dos documentos de esta entrega. Los cambios funcionales locales de cabina, vitrina y staging quedan fuera: las referencias a esas funciones describen la inspección local, no código agregado por esta etiqueta.

## Modelo de datos — 5 de diciembre de 2026

El titular autorizó consultar exclusivamente la base DEV existente en lectura. El worktree de saneamiento rechazó correctamente una instancia ajena; se identificó el propietario y se reutilizó su propia guarda, sin alterar configuración o servicios.

Se generó [db-export.json](../db-export.json): 15 colecciones de negocio, 44 referencias lógicas (22 entre colecciones exportadas), 0 claves foráneas impuestas por MongoDB, cinco colecciones con datos y productos como mayor conteo (6). Autenticación y metadatos técnicos excluidos; deseos no se cuenta porque su colección no existe. No se escribieron datos ni índices. Cuatro pruebas del exportador aprobadas, cero fallos/omisiones, más comprobación del JSON e índice único real.

Valores, regla protegida por índice, reproducción y límites: [entrega del modelo](../ENTREGA_MODELO_DATOS_SEMANA_8.md). El mínimo académico de 20 tablas no se alcanza. La base DEV y sus esquemas no son la versión funcional de main; publicar este export no equivale a publicar sus funcionalidades.

## Integración TK-01 a main — 5 de diciembre de 2026

El titular autorizó alinear main con la rama que declara desplegada en Render. Se integra origin/codex/tk-01 85a9a18 conservando esta bitácora, seguridad, export y herramienta de metadatos. El único conflicto era esta bitácora; se conservó la versión de main con los resultados del modelo. No se modifican variables, bases, flags ni servicios. GitHub no ofrece registros de despliegue para acreditar el SHA exacto de Render: no se afirma despliegue nuevo. CI de integración ejecuta la selección general, no la excepción acotada de la rama TK-01.

Validación de integración: `npm run dev:test` aprobado sobre `7e751ec`, informe [tests-main-tk01.json](../integracion/tests-main-tk01.json). Grupos Node 129, 89, 132 y 28 aprobados; Angular 199; cero fallos y cero omitidas en el runner. Compilación aprobada con 12 avisos de presupuesto. El primer intento detectó que una prueba beta heredaba MIO_DEV_PROFILE: se aisló su entorno sintético sin modificar guardas de producción; las ocho pruebas dirigidas y la repetición completa pasaron. CI general del candidato corregido aprobada. El cierre documental conserva su propio check antes de fusionar. No se ejecutó smoke HTTP ni se inició otra instancia DEV para preservar la existente. Se reutilizaron dependencias; sin instalaciones ni conexiones a proveedores reales.
