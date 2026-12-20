# MIO

MIO organiza el catálogo, apartados, pedidos, cobros registrados y entregas de
pequeñas tiendas hondureñas que venden por redes sociales. No procesa pagos ni
custodia dinero. Autor: Tony Sosa. Segmento objetivo, sin cliente formal acreditado.

Token público de propiedad académica: `LEARN-CAP-D03DECFA`.

## Estado de entrega — M10, frontend publicado

M10 integrado por [PR #32](https://github.com/TonyBSosa/Mio/pull/32).
Frontend actual publicado en Render: `e62301e`, [PR #36](https://github.com/TonyBSosa/Mio/pull/36),
tarjeta de reserva según referencia y texto «MongoDB y Mongoose.» en la presentación.
[CI de integración aprobado](https://github.com/TonyBSosa/Mio/actions/runs/50631846411):
backend 213 aprobadas/25 omitidas, Angular 278 aprobadas y build correcto.
La regresión Mongo completa corresponde a DEV/C8; esta publicación no repite seis
flujos autenticados en producción. [Evidencia y rollback actuales](docs/integracion/ui-reserva-presentacion.json).
C1/C2 aprobados; C3/C4 de nuevas colecciones cancelados. Se conserva MongoDB/Mongoose,
aceptados por el docente, y el modelo actual. **Mínimo de 20 entidades: NO ACREDITADO**.
Existen 14 entidades de negocio conservadoras, tres auxiliares y cinco AUTH;
los documentos embebidos no se cuentan como colecciones adicionales.

C5 comprobó seis flujos por HTTP con Mongo real local y proveedores simulados.
C6 preparó documentación, ocho capturas ficticias por rol y un simulacro de
recuperación del formato 2 del respaldo programado en una réplica desechable.
Eso no acredita seis recorridos de navegador en producción, correo real,
instalación PWA física, sincronización remota o recuperación de paquetes reales.

- [Estado compacto](PROJECT-STATUS.md) y [matriz de cumplimiento](docs/M10-MATRIZ-CUMPLIMIENTO.md).
- [Manual por rol](docs/manual.md), [guion de cinco minutos y recorrido de cuatro pasos](docs/DEMO-M10.md).
- [HTML final C7 aprobado](frontend/public/presentacion-mio.html), integrado sin cambios en C8.
- [Contenido documental previo](docs/PRESENTACION-CONTENIDO-M10.md), antecedente C6 conservado.
- [Cierre documental C6](docs/M10-C6-DOCUMENTACION.md), [verificación C5](docs/M10-C5-VERIFICACION.md).
- [Resultados C8](docs/M10-C8-VERIFICACION.md) y [plan de despliegue/rollback](docs/M10-C8-DESPLIEGUE-ROLLBACK.md).

Presentación independiente sin sesión: `http://127.0.0.1:4207/presentacion-mio.html`,
con DEV activo. Validada también en el preview del build en 4307. URL productiva
verificada: [presentación pública](https://mio-web.onrender.com/presentacion-mio.html).
Conserva el artefacto salvo el paréntesis retirado por solicitud expresa;
1.142 palabras de main y recursos embebidos. UX/UI
04C.5 ya está integrado; no se reaplica. DEV/preview detenidos al cierre.

## Ejecutar en DEV aislado

Requiere Node 24 o superior, npm compatible con los lockfiles y MongoDB local con
soporte de replica set. Usar un worktree autorizado desde la referencia aprobada
de develop; no trabajar en main/develop ni usar el checkout principal. Solo una
instancia DEV y un runner de integración pueden ocupar los puertos compartidos.
No copiar configuraciones de producción, otros worktrees o POC.

En una instalación nueva autorizada, las dependencias se preparan con
`npm --prefix backend ci` y `npm --prefix frontend ci`. C6 reutilizó dependencias
existentes: no instaló ni actualizó paquetes.

Desde la raíz del worktree:

```powershell
npm run dev:setup
npm run dev:start
npm run dev:status
```

Interfaz: `http://127.0.0.1:4207`; API: `http://127.0.0.1:3007/api`.
`dev:setup` crea o valida el perfil privado `.env.dev` y la instalación propia;
`dev:start` usa las guardas de raíz, instancia y Mongo y prepara fixtures según su
estado. Accesos ficticios en `.local/dev-access.json`, fuera de Git. Para el admin
DEV existente usar `npm run dev:admin:prepare`; acceso en `.local/admin-access.json`.
No publicar esos archivos ni contraseñas. No arrancar `backend/server.js` directamente
para este DEV. Terminar con `npm run dev:stop`.

Las funciones experimentales tienen banderas independientes. El manual explica
las acciones condicionadas; preparar documentación no autoriza activarlas en otros
entornos. LIVE externo/OAuth y multirrol no se habilitan por arrancar el DEV.
La banda académica visible en DEV no prueba que una bandera experimental esté activa.

## Verificar

```powershell
npm run dev:test
```

La regresión usa sus propias instancias Mongo desechables. El resultado nuevo C8 fue:
185 unitarias, 94 wrappers Mongo, 167 internas de reservas, 28 de credenciales y
272 Angular; sin fallos/omisiones, build con 11 avisos CSS. No sumar grupos anidados
como pruebas únicas. [Evidencia](docs/integracion/m10-c8-regresion.json).

`npm run dev:verify:presentation` comprueba el HTML aprobado sin modificarlo.
Preview del build con API DEV propia: `npm run dev:preview:public -- --candidate-only`.
C8 comprobó iconos/manifest/worker, caché sin API e indisponibilidad/recuperación del
preview. No sustituye instalación PWA física o producción.

`dev:smoke` necesita fixtures y un LIVE propio activo; `dev:smoke:m10` necesita además
la demo SIMULATED y el admin DEV preparados. No ejecutar smokes contra producción
ni activar banderas por inferencia. [Pruebas, comandos y límites](docs/pruebas.md).

El nuevo `npm run dev:backup:drill:v2` es solo un simulacro sintético sin argumentos:
usa las herramientas portables autorizadas en `.local`, crea su réplica loopback y
restaura una copia formato 2 en una DB nueva. No recibe paquetes reales, credenciales
ni destinos externos. [Procedimiento y límites](docs/RESPALDOS-RESTAURACION.md).

## Arquitectura, configuración y publicación

Angular 21/TypeScript → API Express/Node → servicios → repositorios/Mongoose → MongoDB.
Los roles, precios, propiedad y estados se validan en servidor. Las transacciones
protegen reservas y ventas; Storage privado mantiene archivos y la API autoriza
concesiones temporales. Socket.IO utiliza salas privadas.

- [Arquitectura](docs/arquitectura.md), [modelo y embebidos](docs/MODELO-DATOS-ACTUAL.md), [export DEV](docs/db-export.json).
- [Seguridad](docs/seguridad.md), [permisos](docs/permisos.md), [decisiones técnicas](docs/decisiones/004-cierre-fase-i.md).
- [Respaldo, restauración y operación](docs/RESPALDOS-RESTAURACION.md), [evidencias](docs/pruebas.md).

`backend/.env.example` es referencia de nombres, no un perfil listo para producción.
Mongo, JWT, correo y Storage se configuran solo en servidor; Angular recibe únicamente
su URL pública de API. Ninguna credencial debe llegar al bundle, documentación o Git.
`render.yaml` describe servicios existentes, cabeceras y reescritura SPA, con despliegue
automático apagado. La guía [PUBLICACION.md](docs/PUBLICACION.md) documenta perfiles y
prerrequisitos: su lectura no autoriza aplicar variables o habilitar funciones.

Una futura publicación requiere autorización del SHA concreto y entorno, validaciones,
configuración privada por perfil, despliegue manual y comprobación posterior de salud,
rutas, proveedores y rollback. C6 no ejecuta esos pasos, merges, pushes o etiquetas.

Referencias configuradas anteriormente, sin nueva verificación productiva C6:
[aplicación](https://mio-web.onrender.com), [API](https://mio-api-ahq2.onrender.com/api/salud),
[repositorio](https://github.com/TonyBSosa/Mio).

## Historial y pendientes

Los nueve informes `INCREMENTO-7.*.md` de la raíz se retiraron del árbol actual;
no son dependencias de la aplicación. Siguen disponibles en Git, por ejemplo:
`git show 8997f607bff283081f21559ba5eb879e7b25b49e:INCREMENTO-7.0.md`.
Para el estado vigente consultar [PROJECT-STATUS.md](PROJECT-STATUS.md).

[Consolidación C1/C2](docs/M10-CONSOLIDACION.md), [bitácora 10](docs/bitacora/semana-10.md),
[visión original](docs/vision.md), [semana 8](docs/ENTREGA_MODELO_DATOS_SEMANA_8.md) y
[snapshot histórico](docs/evidencias/db-export-semana-8.json) conservan procedencia.
No confundir versiones documentales anteriores con la entrega actual.

Restan criterio docente sobre el déficit de entidades, demostración autorizada en
producción, PWA física, notificaciones/proveedor real, publicación del HTML aprobado y
verificación de historial/CI/etiqueta semana-10. La recuperación formato 2 fue ensayada
en DEV; el comando operativo y el ejercicio con paquetes reales siguen pendientes.
