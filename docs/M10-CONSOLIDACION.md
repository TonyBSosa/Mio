# M10-C1 / C2 — candidata de consolidación y evidencia

19/12/2026. Rama codex/m10-cierre, worktree D:/VANGUARDIA/MIO/.worktrees/m10-cierre.
Se ejecuta la autorización de continuar C1 y documentar/verificar el modelo actual.
MongoDB/Mongoose están aceptados para Fase I. No se implementan las seis entidades
antes propuestas. Sin cambios de modelos, migraciones, permisos comerciales,
dependencias, diseño, proveedores o configuración de producción.

## Base y traslados auditados

Develop verificado: 1602ee77ae40fd3c64ccf0b4e739ecb0ad0e1058.
Fuente complementaria: main fcdcde1b8c2061f8b7395599108a089c42219e9c.
Ancestro común 30a8be9; 15 y 18 commits exclusivos respectivamente. La candidata
recupera archivos autorizados sin fusionar ramas, modificar main/develop ni crear commits.

| Recuperado | Procedencia / motivo |
| --- | --- |
| backend/src/scripts/exportarModeloDatos.js | 6cf02aa + 9d4eabb; metadatos DEV y ahora comprobaciones de integridad. |
| backend/test/modelo-datos-export.test.js | Contratos originales y nuevas pruebas funcionales del exportador. |
| backend/test/render-beta.test.js | 7e751ec; configuración sintética sin proveedores/perfiles heredados. |
| docs/ENTREGA_MODELO_DATOS_SEMANA_8.md y bitacora/semana-8.md | Antecedentes académicos, etiquetados como históricos. |
| docs/evidencias/validacion-web-semana-8.md | Evidencia histórica de propiedad pública, no una nueva revisión. |
| docs/integracion/tests-main-tk01.json | Evidencia histórica de la integración de main. |
| docs/evidencias/db-export-semana-8.json | Snapshot original conservado sin alterar conteos. |

Se preservan de develop privacidad de nombres públicos, retorno OAuth, filtros de
artículos/categorías y selector de pruebas de tiendas públicas. No se traslada la
expectativa antigua de publicar el nombre personal como fallback.

El checkout principal conserva todos sus cambios. Siete archivos pendientes ya
coincidían con develop normalizando EOL; los restantes no autorizan sobrescribir
funciones recientes. No se han descartado. Dependencias existentes reutilizadas
con lockfiles idénticos; no se instalaron ni actualizaron paquetes. DEV privado propio.

## Modelo y validación

[MODELO-DATOS-ACTUAL.md](MODELO-DATOS-ACTUAL.md) justifica 22 esquemas, clasificación,
embebidos y contratos. Describir una relación o un subdocumento no agrega entidades.
El ejecutor conserva formato histórico y agrega clasificación, presencia real,
conteos de integridad y comparación de índices. No modifica modelos, DB o índices.

Resultados de la candidata: [integracion/m10-c1-c2.json](integracion/m10-c1-c2.json).
Pruebas históricas y actuales quedan separadas. Ejecución satisfactoria del export
no equivale a integridad sin observaciones, ni DEV acredita producción.

## Cierre aprobado de C1/C2 y continuidad C5

El responsable aprobó el cierre de C1/C2 y canceló C3/C4 destinados a colecciones
nuevas. La descripción anterior registra el alcance de C1/C2, cuyos modelos no
cambiaron. C5 corrigió después un defecto confirmado de inmutabilidad mediante
hooks de tres modelos, sin agregar campos, índices o colecciones.
[Verificación C5](M10-C5-VERIFICACION.md) y
[matriz actualizada](M10-MATRIZ-CUMPLIMIENTO.md).

## Siguiente paso

Revisar C5 local y evidencia antes de autorizar commit, integración o publicación.
El resto del cierre M10 mantiene pendientes manual por rol, HTML, demo productiva
autorizada, prueba física PWA y semana-10. No iniciar otro incremento. Consumo: N/D.
