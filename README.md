# MIO

> **Worktree de integración MIO-DEV — incremento 7.0.** Arranque aislado: `npm run dev:setup` y `npm run dev:start`, desde `D:\VANGUARDIA\MIO-DEV`. Interfaz: `http://127.0.0.1:4207`. Usa únicamente fixtures y MongoDB propios; TikTok está deshabilitado. Instrucciones, credenciales locales, pruebas, límites y plan siguiente en [INCREMENTO-7.0.md](INCREMENTO-7.0.md). No ejecutar el arranque normal de backend en este worktree.

> **Incremento 7.1 — consolidado localmente antes de 7.2.** Identidades externas y emisores sin registro mediante contratos internos, sin OAuth real ni endpoints ficticios. Preparar índices solo en DEV: `npm run dev:identity-indexes`. Regresión completa: `npm run dev:test`. Modelos, seguridad, resultados y decisiones pendientes en [INCREMENTO-7.1.md](INCREMENTO-7.1.md). Los flags siguen apagados.

> **Incremento 7.2 — consolidado localmente antes de 7.3.** Inventario único para piezas, pedidos, reservas, vencimientos y comprobantes; sin migración cuantitativa. Ver [INCREMENTO-7.2.md](INCREMENTO-7.2.md) y sus contratos. TikTok continúa apagado.

> **Incremento 7.3 — consolidado localmente antes de 7.4.** Solicitudes sin cuenta, recuperación por vínculo verificado y carrito por vendedor sobre reservas existentes. Ver [INCREMENTO-7.3.md](INCREMENTO-7.3.md). No activa OAuth ni TikTok reales.

> **Incremento 7.4 — consolidado localmente antes de 7.5.** Cabina existente con proveedor simulado, inventario y reservas integrados. Ver [INCREMENTO-7.4.md](INCREMENTO-7.4.md). TikTok real sigue bloqueado.

> **Incremento 7.5 — rama de revisión `codex/7.5-vitrina-publica`.** Una sola vitrina con políticas públicas, bolsa de visita y compras verificadas. Vendedor: `http://127.0.0.1:4207/live-activo`; comprador en sesión independiente: `http://localhost:4207/catalogo/507f1f77bcf86cd799439101`. Preparación: `dev:start`, `dev:demo:live`, reinicio DEV y `dev:demo:live:prepare`. Después de aceptar comentarios de ana.demo: `npm run dev:demo:buyer:link` (solo fixture privado). Regresión: `npm run dev:test`; HTTP: `npm run dev:smoke:vitrina`. Instrucciones, datos de acceso privados, límites, capturas y reversión en [INCREMENTO-7.5.md](INCREMENTO-7.5.md). Sin OAuth real, pagos nuevos o implementación de 7.6. Valores predeterminados apagados; demo controlada de ocho horas.

Aplicación web para organizar clientes, piezas únicas y pedidos de tiendas que venden por redes sociales o transmisiones en vivo.

Token de propiedad del curso: `LEARN-CAP-D03DECFA`

## Módulo 8 — Seguridad

- [Revisión de amenazas y evidencia aplicable a MIO](docs/seguridad.md).
- [Bitácora y pendientes de la semana 8](docs/bitacora/semana-8.md).

Documentación preparada; entrega completa pendiente de resolver dependencias críticas,
cabeceras y privacidad, y de verificar el entorno publicado. Pantalla administrativa
de auditoría excluida por decisión del titular. Versión documental: [semana-8](https://github.com/TonyBSosa/Mio/releases/tag/semana-8).

## Módulo 7 — Pruebas e integración continua

- [Estrategia por riesgo, comandos y límites de cobertura](docs/pruebas.md).
- [Bitácora de la semana 7](docs/bitacora/semana-7.md).
- [Workflow de pruebas y compilación](.github/workflows/pruebas.yml).

Rama: `codex/semana-7-pruebas-ci`. CI ejecuta backend, pruebas Angular y build
en cada push y PR. El cierre completo requiere además E2E real, integraciones
MongoDB, protección de main y verificación del tercer flujo en producción;
consultar la estrategia para el estado y alcance de esta entrega.

## Entrega de la semana 1

- Aplicación: https://mio-web.onrender.com
- Repositorio: https://github.com/TonyBSosa/Mio
- API: https://mio-api-ahq2.onrender.com
- [Visión, problema, evidencia, Lean Canvas, hipótesis y alcance](docs/vision.md).
- [Bitácora de la semana 1](docs/bitacora/semana-1.md).
- Versión requerida por el curso: etiqueta o release `semana-1` (pendiente de publicar).

## Preparación de la semana 2

- [Mapa de historias por rol y cortes](docs/mapa-historias.md).
- [Backlog: 18 historias y criterios de aceptación](docs/backlog.md).
- [MVP y plan de diez semanas](docs/plan.md).
- [Definición de Hecho](docs/definicion-de-hecho.md).
- [Lista de entrega y aceptación de la primera historia](docs/ENTREGA_SEMANA_2.md).
- [Bitácora de semana 2](docs/bitacora/semana-2.md).
- [Estudio previo al reto del módulo 2](docs/academico/PREPARACION_RETO_MODULO_2.md).

El [backlog está publicado en GitHub Issues](https://github.com/TonyBSosa/Mio/issues): 18 historias, 11 del MVP. HU-01 fue [verificada en producción](docs/evidencias/HU-01-produccion.md), incluyendo códigos por tienda y vista móvil. Versión de entrega: [semana-2](https://github.com/TonyBSosa/Mio/releases/tag/semana-2).

## Entrega de la semana 3

- [Modelo de datos completo en Mermaid y diccionario](docs/modelo-datos.md).
- [Bitácora y flujo central con persistencia real](docs/bitacora/semana-3.md).
- [Repaso del módulo 3 con ejemplos de MIO](docs/academico/PREPARACION_RETO_MODULO_3.md).
- Versión de entrega: [semana-3](https://github.com/TonyBSosa/Mio/releases/tag/semana-3).

El modelo distingue las seis colecciones implementadas del diseño futuro. Continúa MongoDB; no se ejecutó una migración ni se implementaron abonos como parte de esta entrega.

## Estado del prototipo

Prototipo publicado con registro/inicio de sesión, clientes, catálogo de productos, eventos live, pedidos con o sin live y resúmenes. Los pedidos se capturan manualmente; MIO no transmite video ni lee comentarios de redes sociales automáticamente. Los pagos actuales se clasifican como pendientes o pagados; no hay registro de abonos parciales.

El despliegue y la conexión con MongoDB se observaron en los registros de Render compartidos durante la preparación. Las pruebas de servicio usan repositorios simulados; no certifican concurrencia ni integridad de la base real. La validación con tiendas sigue pendiente.

## Preparación de la semana 5 — Pruebas con usuarios

- [Guion, métricas, fichas y ejemplo simulado](docs/pruebas-usuarios.md).
- [Bitácora de semana 5 y pendientes de cierre](docs/bitacora/semana-5.md).

Versión documental: [semana-5](https://github.com/TonyBSosa/Mio/releases/tag/semana-5). Las sesiones reales siguen pendientes. El ejemplo está identificado como ficticio y no valida las hipótesis; la publicación de la versión no completa el requisito de usuarios reales.

## Preparación de la semana 6 — Segundo flujo y decisiones

- [Arquitectura: contexto, contenedores, capas y carpetas](docs/arquitectura.md).
- Decisiones: [interfaz y API separadas](docs/decisiones/001-interfaz-api-separadas.md) y [comprobantes privados](docs/decisiones/002-comprobantes-privados.md).
- [Bitácora y uso de IA](docs/bitacora/semana-6.md).
- [Flujo de entregas: modalidad, lugar, fecha y confirmación](docs/flujo-entregas.md), con [su decisión registrada](docs/decisiones/003-programacion-entregas.md).
- [Requisitos, evidencia y pasos de cierre](docs/ENTREGA_SEMANA_6.md).

El flujo de entregas está implementado localmente y compila. Faltan vincularlo a pruebas reales de usuarios, verificarlo en producción, acreditar dos PR conformes y publicar `semana-6`.

## Tecnologías y ejecución local

Angular 21 y TypeScript para la interfaz; Node.js, Express 5, Mongoose 9 y MongoDB para la API y persistencia. Se requiere una versión de Node compatible con las dependencias de ambos package.json y npm.

1. Desde `backend`, ejecutar `npm ci`.
2. Copiar `backend/.env.example` a `backend/.env`; configurar `MONGO_URI` para una base de desarrollo y un `JWT_SECRET` propio. No versionar el archivo `.env`.
3. Desde `backend`, ejecutar `npm run dev` (API local en el puerto 3000, salvo configuración distinta).
4. Desde `frontend`, ejecutar `npm ci` y `npm start` (interfaz en http://localhost:4200).

La configuración local de Angular utiliza http://localhost:3000/api. En Render, `npm run build:deploy` genera la configuración pública a partir de `PUBLIC_API_URL`. Credenciales y conexión MongoDB permanecen exclusivamente en el backend. Desarrollo y producción deben usar bases y secretos distintos.

## Verificación

- Backend: ejecutar `npm test` desde `backend`.
- Frontend: ejecutar `npm run build` desde `frontend`.
- Despliegue: consultar [PUBLICACION.md](docs/PUBLICACION.md).
- Prueba manual de entrega: registrar un vendedor de prueba, iniciar sesión, crear cliente y producto, registrar pedido y recargar una ruta interna. Documentar el resultado antes de afirmar que todo el flujo está verificado.

En el plan gratuito la API puede suspenderse por inactividad; abrirla antes de una demostración.

## Entrega de la semana 4 — Login y roles

- [Matriz de permisos, roles y propiedad del dato](docs/permisos.md).
- [Bitácora de implementación, pruebas y pendientes de producción](docs/bitacora/semana-4.md).
- Versión: [semana-4](https://github.com/TonyBSosa/Mio/releases/tag/semana-4).
- Recuperación de contraseña en `/recuperar`; requiere configurar SMTP en el backend. Ver [configuración de publicación](docs/PUBLICACION.md).

La sesión vence en 30 minutos y se revoca en servidor al cerrar sesión. Tras desplegar esta versión hay que volver a iniciar sesión. Los tres roles se validan contra MongoDB en cada petición y cada vendedor opera sobre su propia tienda. Las cuentas de demostración y sus credenciales se comparten por el canal privado del curso.

## Módulo 8 — Seguridad

- [Revisión de seguridad aplicable a MIO](docs/seguridad.md).
- [Bitácora de la semana 8](docs/bitacora/semana-8.md).
- [Versión documental semana-8](https://github.com/TonyBSosa/Mio/releases/tag/semana-8).

La revisión documenta controles existentes y pendientes; no certifica cierre de seguridad
ni despliegue. Pantalla administrativa de auditoría excluida por decisión del titular.

Modelo de datos de semana 8: [valores, regla y límites](docs/ENTREGA_MODELO_DATOS_SEMANA_8.md), [export DEV](docs/db-export.json).
