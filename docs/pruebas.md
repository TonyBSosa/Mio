# Estrategia de pruebas — módulo 7

Se prioriza el daño de un fallo: acceso a otra tienda, importes incorrectos,
duplicación de una pieza única y pérdida del recorrido comercial.

| Foco | Qué se comprueba | Nivel y evidencia existente |
|---|---|---|
| Reglas del negocio | Una pieza no se vende dos veces; cantidades válidas; entrega con modalidad y lugar válidos | Unitarias y servicios: `backend/test/pedido-venta-directa.test.js`, `entregas.test.js`, `producto-codigo.test.js` |
| Permisos y propiedad | Sesión requerida, rol leído del servidor, aislamiento de tienda, revocación | Integración HTTP con repositorios simulados: `backend/test/auth-permisos.test.js`, `solicitudes-apartado.test.js` |
| Dinero | Indicadores, pago independiente de entrega y consistencia de comprobantes | Unitarias: `indicadores.test.js`, `entregas.test.js`; MongoDB: `comprobantes-mongo.test.js` |
| Flujo central | Cliente, pieza, pedido, pago y entrega conservan estado | Componentes Angular: `frontend/src/app/pages/pedidos/pedidos.spec.ts`; integración: `entregas-mongo.test.js`, `reservas-mongo.test.js` |

## Ejecutar y reproducir

Node 24 y npm; desde la raíz:

```sh
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend test
npm --prefix frontend test -- --watch=false
npm --prefix frontend run build
```

Cada prueba debe preparar datos propios, ejecutar una acción y comprobar un
resultado observable. Debe fallar si se rompe la regla que nombra. Las pruebas
HTTP locales abren puertos loopback; necesitan permiso de conexión a localhost.
Los mocks se restauran por el runner y no acreditan persistencia real.

## Persistencia aislada

La ejecución predeterminada omite las integraciones MongoDB cuando faltan sus
variables. El workflow inicial conserva ese comportamiento; verde no significa
que MongoDB se haya probado. Nunca configurar estas variables con producción.

`MIO_ENTREGAS_MONGOD`, `MIO_CONCURRENCIA_MONGOD` y `MIO_RESERVAS_MONGOD` indican
la ruta de un binario mongod para iniciar instancias desechables. Las otras suites
declaran en su cabecera la URI de pruebas requerida; reservas y comprobantes
necesitan transacciones y replica set. Revisar sus validaciones antes de ejecutarlas.
SMTP y almacenamiento se simulan; no se envían mensajes ni se suben comprobantes reales.

## Integración continua

`.github/workflows/pruebas.yml` corre en cada push y pull request: obtiene código,
prepara Node, instala con lockfiles, ejecuta backend/Angular y compila producción.
Un error impide publicar el artefacto. El workflow no despliega por sí mismo.

El check que debe exigirse al integrar es **Pruebas y build**. La protección de
`main` se verifica por separado en GitHub. Render debe configurarse para desplegar
después de los checks; subir un workflow no cambia esa configuración externa.

## Pendientes del cierre completo

- Añadir una prueba de navegador del flujo central con frontend, API y base aislada reales. Las pruebas Angular con servicios simulados no son extremo a extremo.
- Ejecutar las integraciones MongoDB en CI y distinguirlas de las omitidas.
- Verificar protección de main, publicación condicionada y tercer flujo en producción.

Esta estrategia registra cobertura existente y límites observados; no presenta
las capturas del curso como evidencia de ejecución de MIO.
