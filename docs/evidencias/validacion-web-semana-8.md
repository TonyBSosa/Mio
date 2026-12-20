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

## Publicación comprobada

Con autorización explícita del titular se fusionó el PR #30 y se desplegó únicamente mio-web en su servicio estático existente. Commit publicado: f81bb8dcd8161e6e89d8395bf9910ea268f2bfd7. Render confirmó Deploy succeeded / Live en dep-dcacna97lnhs73b2qmjg. Se eligió Deploy a specific commit; la rama configurada codex/tk-01 no se cambió. Las variables, hooks y configuración de ambos servicios permanecieron intactos; no se ejecutó despliegue del backend.

Antes de publicar, las cabeceras de los servicios en Render confirmaban 85a9a18 como última versión desplegada de frontend y backend. La diferencia del frontend entre ese commit y f81bb8d era exclusivamente frontend/public/verificacion.txt; no se incorporaron funciones nuevas ni cambios visuales al publicar el token.

Verificación externa posterior: https://mio-web.onrender.com/verificacion.txt devuelve HTTP 200, Content-Type text/plain; charset=utf-8 y exactamente LEARN-CAP-D03DECFA más fin de línea. La API https://mio-api-ahq2.onrender.com/api/pedidos mantiene HTTP 401 sin sesión. CI de main f81bb8d aprobado. No se declara que la publicación del token resuelva las comprobaciones de login/portal del evaluador; sigue siendo necesaria una nueva validación del titular.

Se utilizó la skill local computer-use para operar únicamente las pestañas Render existentes mediante CUA. No se mostraron ni copiaron hooks, credenciales o valores privados. Consumo real: N/D.
