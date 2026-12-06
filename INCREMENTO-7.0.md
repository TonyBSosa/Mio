# Incremento 7.0 — Entorno integrado de desarrollo

29 de noviembre de 2026. Preparación técnica sobre MIO `046e105`. Sin integración del conector real, cambios de modelos comerciales, migraciones de producción ni inicio del incremento 7.1.

## Worktree y protección

Rama central: `feature/tiktok-live-integration`. Rama secundaria 7.0: `codex/incremento-7-0-entorno`, con entrega local mediante fast-forward a la central. No se publica ni se integra en main. La copia original `D:\VANGUARDIA\MIO` permanece en main y conserva su carpeta POC no versionada.

El worktree administrado se encuentra en `C:\Users\Tony_\.codex\worktrees\mio-dev\MIO`. `D:\VANGUARDIA\MIO-DEV` es una junction nueva hacia ese mismo directorio: no es otra copia ni se movieron archivos. Codex administra la ubicación real; usar cualquiera de esos accesos para los comandos.

Referencias históricas POC usadas durante el desarrollo local. Sus archivos comprimidos se excluyen de esta distribución; `docs/integracion/referencias.json` conserva únicamente procedencia y hashes:

- TikTok POC: 81 archivos, versión `cd8e16368fa4`.
- Buyer-Experience: 36 archivos, versión `a04ce0c000c4`.

Durante la captura histórica se intentó excluir configuraciones `.env*`, claves/certificados, dependencias instaladas, bases de datos, informes de espectadores, medios y cachés. Se anonimizaron referencias de cuentas LIVE conocidas y handles en la documentación incluida. La auditoría posterior detectó credenciales precargadas en una referencia: la afirmación histórica de saneamiento no acredita que sea publicable. Ambas referencias se omiten por seguridad y derechos sin confirmar. Los originales no se modificaron ni se detuvo Antigravity. Las imágenes y configuraciones privadas no forman parte de la referencia; el manifiesto delimita su alcance.

No se utilizó `git add .`. Las claves, datos y logs locales están ignorados. No se copió configuración privada desde MIO ni desde las POC.

## Arranque y configuración

Requisitos: Windows, Node 24, MongoDB oficial en `C:\Program Files\MongoDB\Server\8.2\bin\mongod.exe` y dependencias de los lockfiles instaladas por separado.

```powershell
cd D:\VANGUARDIA\MIO-DEV
npm --prefix backend ci
npm --prefix frontend ci
npm run dev:setup
npm run dev:start
```

`dev:setup` crea `.env.dev` y `.local/installation.json` con una identidad de instalación y JWT propios. No lee ningún `.env` de los otros proyectos. No sobrescribe configuraciones existentes/incompletas. `.env.example` documenta las variables; no copiar sus marcadores como secretos. No introducir credenciales de proveedores reales.

| Servicio | Dirección/propiedad |
|---|---|
| Angular | `http://127.0.0.1:4207` |
| API existente de MIO, perfil DEV | `http://127.0.0.1:3007/api` |
| Health DEV | `http://127.0.0.1:3007/__dev/health` |
| Control privado de procesos | loopback 3008, bearer aleatorio local, sin acceso desde navegador con Origin |
| MongoDB | loopback 27207, replica set `mioDev7` |
| Base exclusiva | `mio_pruebas_integracion7` |
| Datos de Mongo | `.local/mongo` del worktree |

La interfaz muestra «MIO-DEV · INTEGRACIÓN 7.0 · Datos ficticios · TikTok deshabilitado». Se conserva el diseño y las pantallas existentes. La configuración Angular `integration` apunta únicamente a la API 3007; no se sobrescribe la configuración normal ni la de producción.

El supervisor inicia procesos propios ocultos en Windows. Comprueba puertos libres antes de iniciar; no mata procesos que ya los ocupen. La parada se pide al supervisor mediante su credencial privada de instalación, no mediante nombres genéricos de procesos. Mongo se cierra por su comando administrativo después de comprobar su dbpath propio.

## Guardas de aislamiento

- Validar que la raíz sea un worktree distinto del checkout original y que coincida con la instalación creada.
- URI exacta a 127.0.0.1:27207, base y replica set fijos; no admite SRV, host remoto, otra base, otro puerto o modo producción.
- Comprobar `getCmdLineOpts`/dbpath, replica set, primario y marca `_dev_metadata` antes de operar. Una base no vacía sin marca propia se rechaza.
- La entrada habitual `backend/server.js` se detiene antes de dotenv/Mongo cuando se ejecuta desde el worktree. Usar `dev:start`.
- Hijos con entorno seleccionado; no heredan claves SMTP, Storage, TikTok, NODE_OPTIONS ni URIs de pruebas del proceso anfitrión.
- SMTP y Storage son adaptadores exclusivos de `scripts/dev/api.cjs`; no se cambian los servicios comerciales ni se habilitan proveedores externos. Correos e imágenes ficticios quedan acotados en RAM, sin logs de tokens ni bandeja pública.
- La entrada API es loopback y verifica Host local. El control de procesos no acepta Origin y exige un bearer guardado únicamente en `.local/runtime.json`.
- Todos los flags nuevos permanecen apagados. El parser rechaza además `LIVE_CAPTURE_MODE=tiktok` por el bloqueo comercial, aunque se intente establecerlo manualmente.

Mongo DEV no tiene autenticación de servidor: está limitado a loopback y contiene únicamente datos sintéticos. No es una configuración de despliegue ni debe exponerse mediante túneles. Las contraseñas de aplicación sí se almacenan hasheadas; el JWT es distinto de MIO.

## Fixtures y acceso manual

Se inicializan dos vendedores, dos compradores globales convencionales, dos perfiles, un LIVE comercial ficticio por vendedor, tres piezas por vendedor y contactos ficticios. No se inicia una transmisión ni se envía un comentario a TikTok.

Las claves aleatorias de desarrollo se encuentran **solo localmente** en `.local/dev-access.json`, ignorado por Git. Abre ese archivo privadamente y utiliza `sellerA` para probar la Cabina o `buyerA` para el comprador. No pegues su contenido en chats o documentos. Nunca se imprimen passwords ni tokens en los informes.

Los usuarios de seed están marcados como correos ficticios verificados; es preparación de fixtures, no una modificación o desactivación del middleware de autenticación. El login y la sesión pasan por los servicios convencionales de MIO.

Para comprobar las reservas PREEXISTENTES se conserva su restricción original: `NODE_ENV=test`, base `mio_pruebas_*`, replica set y dos vendedores ficticios en la allowlist de `RESERVAS_PRUEBA_HABILITADAS`. Esto no habilita ninguna función nueva de TikTok, vinculación o carrito.

Vitrina ficticia: `http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101`.

## Scripts

```powershell
npm run dev:status    # Estado y flags, sin secretos
npm run dev:start     # Inicia solo DEV; conserva los datos
npm run dev:stop      # Detiene solo el supervisor y sus procesos
npm run dev:seed      # Inicializa una vez; no sobrescribe fixtures existentes
npm run dev:reset     # Con DEV activo: restablece solo los propietarios ficticios conocidos
npm run dev:test      # Línea base completa, incluidas pruebas Mongo sin omitir
npm run dev:smoke     # Recorrido HTTP convencional sobre las fixtures DEV
```

El reset no usa `dropDatabase`. Selecciona los cuatro IDs ficticios definidos y sus datos relacionados, conserva otros propietarios y la marca de instalación. Revoca las sesiones de esas fixtures y reinicia la API. Se validó con un propietario sintético distinto conservado en la misma colección. No elimina archivos de otros proyectos. Storage en RAM pierde las imágenes al reiniciar: sus metadatos no demuestran una carga externa persistente.

El script de snapshot es exclusivamente de mantenimiento local; escribe en `.local/references/` (ignorado), sin declarar el contenido publicable ni comprobar sus derechos. Las referencias históricas contenían credenciales precargadas potencialmente utilizables y no deben redistribuirse.

El script de snapshot es de mantenimiento: `npm run dev:snapshot` crea otra referencia si los autores cambian las fuentes; no modifica las POC ni interpreta esa nueva versión como aprobada para integrar.

## Línea base y evidencia

Referencia original antes de las modificaciones: backend 40 aprobadas/10 omitidas por infraestructura ausente; Angular 83 aprobadas. Compilación original correcta con ocho advertencias CSS. No se ejecutó la instancia de producción.

La línea base ampliada del worktree se registra en `docs/integracion/baseline.json`:

| Grupo | Resultado |
|---|---|
| Servicios y HTTP, incluidas 3 guardas DEV nuevas | 43 aprobadas, 0 omitidas |
| Wrappers Mongo y concurrencia/entregas | 8 aprobadas, 0 omitidas |
| Runner interno transaccional de reservas, vencimientos, comprobantes y consistencia | 25 aprobadas, 0 omitidas |
| Credenciales, recuperación y verificación con Mongo físico standalone | 28 aprobadas, 0 omitidas |
| Angular | 83 aprobadas |
| Compilación Angular | Correcta; mismas 8 advertencias CSS |
| Recorrido API sobre DEV | 8 comprobaciones aprobadas |

Los conteos de backend suman 104 registros del runner, incluyendo contenedores/subpruebas y el runner interno. No son 104 casos comerciales independientes ni incluyen las 110 pruebas de la POC. No se presenta el transporte SMTP o Storage simulado como proveedor real.

Las pruebas Mongo originales usan instancias temporales propias y puertos 27182, 27191, 27196 y 27197. El script verifica que estén disponibles y cada wrapper verifica su instancia; no usa el puerto Mongo de la POC ni la BD de la aplicación DEV para sus pruebas destructivas. Las pruebas transaccionales conservan sus aserciones de `skipped 0`.

`docs/integracion/smoke.json`: login de cuatro cuentas, datos Cabina/productos/clientes/LIVE activo, pedido manual, aceptación transaccional de reserva, comprador/vendedor ajeno rechazados, ausencia de doble venta, catálogo sin pieza reservada y acceso sin sesión rechazado. Los tokens se usan solo en memoria y se cierran al finalizar.

`docs/integracion/lifecycle.json`: reset de fixtures y conservación de otro propietario sintético. También se verificó detener/reiniciar el entorno conservando la misma instalación y su base. Revisión visual: bienvenida con rótulo DEV, vitrina con tres piezas ficticias y formulario convencional de login. El login completo fue validado por HTTP y pruebas Angular, no se afirma una prueba manual de navegador autenticado.

Advertencias preexistentes conservadas: presupuestos CSS en bienvenida, entrega-dialog, dashboard, live-activo, pedidos, resumen, productos y catalogo-publico. Mongo/Mongoose emite deprecaciones de la opción `new`; no se hicieron actualizaciones forzadas ni cambios comerciales para silenciarlas. Logs completos solo en `.local/`.

## Diseño y decisiones pendientes

- `docs/integracion/CONTRATOS-7.0.md`: identidad, solicitudes, reservas, inventario, carrito, pedido, comprobantes, eventos, catálogo y auditoría.
- `docs/integracion/REGLAS-COMERCIALES-7.0.md`: principios aprobados y tres alternativas para comprobante en revisión. Recomienda evaluar retención acotada y excepción manual; no cambia la protección vigente de MIO.
- `docs/integracion/PLAN-7.1.md`: alcance propuesto de identidad y contratos; requiere aprobación antes de implementar.

No se instalaron Socket.IO ni TikTok-Live-Connector en MIO-DEV. Licencia, condiciones de TikTok/Euler, aprobación de Login Kit, evidencia de vinculación y reglas de comprobantes continúan como bloqueos antes de una integración comercial.
