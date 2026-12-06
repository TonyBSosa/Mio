# Verificación web del módulo 8

Comprobación del 5 de diciembre de 2026 (America/Tegucigalpa), sin sesión y sin credenciales. Se consultaron únicamente rutas públicas y el rechazo de una API protegida; no se descargaron pedidos privados ni se enviaron formularios.

| Ruta | Resultado observado |
|---|---|
| https://mio-web.onrender.com/login | HTTP 200, HTML con app-root, sin formulario de contraseña en el HTML inicial |
| https://mio-web.onrender.com/pedidos | HTTP 200, HTML con app-root, del mismo tamaño que login; no acredita acceso a datos de pedidos |
| https://mio-api-ahq2.onrender.com/api/pedidos | HTTP 401 sin sesión, respuesta JSON de 39 bytes |
| https://mio-web.onrender.com/verificacion.txt | HTTP 404 antes de publicar este cambio |

Angular construye el formulario de login y aplica sus guards al ejecutar JavaScript. El HTTP 200 de la página base no prueba una fuga, pero esta comprobación HTTP tampoco sustituye un recorrido de navegador ni una auditoría de todas las API. Se debe distinguir HTML público de la aplicación, navegación autenticada y autorización del backend.

El formulario y su conexión existen en frontend/src/app/pages/login/login.html y login.ts; la ruta pedidos utiliza accesoRol y la API valida sesión y permisos en servidor. No se añade un formulario ficticio ni se elimina una guarda para satisfacer el verificador.

## Cambio preparado

frontend/public/verificacion.txt contiene exclusivamente el código público de propiedad académica LEARN-CAP-D03DECFA, ya presente en README. No es una credencial. frontend/angular.json incluye public mediante assets con glob **/*, por lo que la compilación lo debe copiar a la raíz publicada.

No se modifican autenticación, roles, guardas, diseño, dependencias ni proveedores. El archivo solo quedará accesible después de construir y desplegar el frontend que lo incluya. Su creación en Git no acredita publicación en Render. El origen configurado de Render debe verificarse antes de desplegar: el titular indicó previamente TK-01 y no se cambió esa configuración en este trabajo.

Los avisos del evaluador sobre login y portal requieren comprobar su compatibilidad con aplicaciones Angular y revisar el resultado en navegador. No se declara que estén resueltos por añadir el token. Las rutas de API y pantalla tienen propósitos diferentes; no se presenta una API como si fuese la pantalla del portal.

Validación local: contenido literal del token, configuración de assets, diff y enlaces revisados. No se arrancaron servicios ni se ejecutaron nuevamente pruebas funcionales por este cambio estático. Consumo real: N/D.
