# Incremento 7.6 — TikTok Login Kit en MIO-DEV

30/11/2026 · America/Tegucigalpa. Implementación local; aceptación personal Sandbox pendiente.

## Base y alcance

La revisión acotada de propiedad, transacciones, proyecciones públicas y regresión de
7.5 no encontró bloqueos críticos. fa7d23e y 6409112 quedaron consolidados por avance
rápido en feature/tiktok-live-integration (antes 358dc6d). Rama de trabajo:
codex/7.6-tiktok-login. Sin merge a main, push, despliegue, cambios en POC ni 7.7.
La evidencia manual de 7.5 aportada por el usuario se distingue de las pruebas
reejecutadas: base-7.6.json registra 199 registros Node, Angular 108 y build aprobado.

## Implementación

- Adaptación CommonJS del adaptador backend/buyers/oauth.js validado en la POC:
  autorización Web oficial, token exchange y User Info server-side. Misma app Sandbox,
  redirect estático y namespaces; no se importa código ejecutable ni datos de la POC.
- createIdentityService.authenticate verifica el resultado del proveedor y reutiliza
  User externo, IdentidadExterna, auditoría, generarToken y Sesion MIO. El comprador
  no requiere email, password local ni teléfono. Login y recuperación locales conservados.
- Clave estable proveedor/app/Open ID, Union ID solo con namespace explícito. Cambiar
  username no cambia cuenta. Unicidad transaccional evita altas duplicadas/huérfanas;
  conflictos de Union ID se rechazan, nunca se fusionan automáticamente. No se asocia
  a una cuenta local por nombre/correo. Fusión/vinculación de cuentas locales queda
  fuera del alcance: el usuario puede seguir usando su autenticación convencional.
- Botón accesible en login y asistencia de vitrina, usando estilos existentes. Mantiene
  destino catálogo/producto/compras validado por backend; no envía solicitudes al entrar.
- Popup: secreto del iniciador en memoria local + prueba de finalización entregada por
  postMessage a origen local exacto. El receptor verifica origen, ventana e ID de flujo.
  Finalización POST de un uso; expiración cinco minutos, prueba final un minuto.
  La sesión MIO nunca aparece en URL ni HTML del callback. State/cookie evita CSRF y
  replay; cookies HttpOnly, Secure y SameSite=Lax; CSP nonce, no-store y no-referrer.
- Tokens TikTok solo en memoria durante intercambio, sin almacenamiento/renovación.
  Revoke local exige sesión y Origin; invalida sesiones externas. Revocación MIO no
  revoca el consentimiento remoto TikTok ni permite reapropiarse del sujeto estable.

## Vinculación preparada, sin Webcast real

identityChallengeService emite código aleatorio, guarda hash y caduca a tres minutos.
Solo un adaptador de servidor futuro puede afirmar la observación de un evento.
Comprueba emisor/ID estable, plataforma, namespace, vendedor, LIVE y revisiones.
Consumo del desafío y control de identidad OAuth ocurren dentro de la transacción de
linkSender, con auditoría y protección ante revocación/cambios concurrentes. Replay,
contexto ajeno, expiración y titularidad contradictoria se rechazan. Una asociación
vigente devuelve alreadyLinked, sin repetir desafío. No hay endpoint para declarar
claims, simulador público ni verificador Webcast instalado. El criterio de propiedad
de reservas sigue exigiendo asociación verificada; username nunca basta.

## Sandbox, ngrok y aislamiento

Se reutilizaron únicamente los campos necesarios de la configuración POC, en lectura,
hacia .local/tiktok-sandbox.env ignorado. El usuario confirmó Target User vigente,
Full Capture OFF y ausencia de exports sensibles; no se inspeccionaron credenciales
personales ni se publicaron secretos. Configuración DEV base sigue con flags apagados.
La excepción Sandbox dura ocho horas y pertenece a esta instalación DEV.

El supervisor inicia ngrok instalado con su configuración/authtoken originales y una
sobreescritura local que desactiva inspección, inspector y logs del agente. No se cambia
el archivo ngrok original. El túnel apunta exclusivamente a 127.0.0.1:3009:

| Método | Ruta pública | Uso |
| --- | --- | --- |
| GET | /health | Disponibilidad sin datos personales |
| GET | /auth/tiktok/start | Inicio para flujo local existente |
| GET | /auth/tiktok/callback | Retorno OAuth validado |

Host y HTTPS exactos, límite de intentos; otras rutas devuelven 404. API 3007, Angular
4207, control 3008, MongoDB 27207, simuladores, comparación POC y administración quedan
fuera del túnel. dev:stop cierra el proceso ngrok propio. Perfil ausente/caducado no
abre gateway. El LIVE activo de demostración, cuando se habilita, es SIMULATED.

## Resultados y límites de evidencia

| Verificación | Resultado | Naturaleza |
| --- | --- | --- |
| OAuth dirigido | 5/5 | HTTP/proveedor TikTok simulados |
| Identidad Mongo dirigido | 28 registros aprobados | MongoDB real aislado, proveedor simulado |
| Angular dirigido | 24 + 18 aprobadas | HTTP/mensajes controlados |
| Regresión final dev:test | 207 registros Node, 111 Angular; 0 fallos/omitidos | MongoDB aislado real, proveedores simulados |
| Build | Aprobado, ocho avisos CSS conocidos | Compilación real |
| Smoke vitrina | 13/13 | HTTP/MongoDB DEV reales, comercio/identidad de fixtures simulados |
| Smoke OAuth | 7/7 | HTTPS ngrok real, redirect oficial, cookies y rutas bloqueadas |
| Navegador | Botón abre ngrok y pantalla oficial TikTok | Navegación real, sin login personal |
| dev:stop/start | Cierre del túnel propio y reapertura comprobados | Procesos reales |
| Perfil OAuth ausente | Login deshabilitado y puerto 3009 cerrado | Arranque DEV real |
| Login/consentimiento/retorno personal | PENDIENTE | Requiere actuación personal |
| OAuth ↔ Webcast y recuperación por vínculo real | PENDIENTE 7.7 | No iniciado |

Evidencia: docs/integracion/tests-7.6.json, oauth-7.6.json y smoke-vitrina-7.6.json.
El fallo intermedio de Angular por consultas nuevas de estado se corrigió mediante
mock explícito en las suites consumidoras; la regresión final completa debe aprobar.
Los avisos de herramientas/dependencias heredados no se resolvieron actualizando paquetes.
No se instalaron dependencias ni se conectaron producción o proveedores LIVE reales.

## Prueba personal

1. Abrir http://127.0.0.1:4207/catalogo/507f1f77bcf86cd799439101 y elegir Consultar mis
   compras. Usar 127.0.0.1, no localhost: el origen del popup está acotado exactamente.
2. En login, pulsar Continuar con TikTok y permitir el popup. Si ngrok muestra Visit Site,
   revisar que el dominio sea decent-zigzagged-ravioli.ngrok-free.dev y continuar.
3. Iniciar sesión personalmente con la Target User autorizada y consentir los scopes
   básicos/de perfil. No compartir contraseña, OTP, código de callback, cookies o tokens.
4. El popup debe cerrarse y regresar a la vitrina con compras abiertas. La cuenta externa
   debe ser comprador sin correo/password/teléfono obligatorio. Que no aparezcan compras
   Webcast es correcto: no hay vínculo real acreditado en 7.6.
5. Cerrar sesión de MIO y repetir con la misma cuenta TikTok: debe conservar la cuenta
   MIO y no crear otra identidad. Denegar consentimiento debe mostrar error sin sesión.
6. Reportar éxito o el mensaje visible. La prueba no se considera aprobada hasta verificar
   retorno, cuenta estable y acceso a API propia en MIO; llegar a TikTok no lo demuestra.

Comandos desde la raíz MIO-DEV: npm run dev:status; npm run dev:oauth:status;
npm run dev:smoke:oauth. Para preparar otra ventana de ocho horas, revisar Sandbox y
Full Capture y ejecutar npm run dev:oauth:prepare -- --capture-confirmed, seguido de
npm run dev:stop y npm run dev:start. Para desactivar OAuth: npm run dev:oauth:off y
reiniciar DEV; para cerrar todo: npm run dev:stop. No arrancar la POC simultáneamente
sobre el mismo dominio ngrok. Reiniciar el servidor invalida flujos OAuth en curso.

## Graphify y consumo

Índice AST local actualizado; raíz real, inventario y hashes del manifiesto comprobados.
.graphifyignore excluye credenciales, .env, .local, node_modules, datos y documentos.
Se reforzó el patrón del enlace .git del worktree y límites privados sin slash final.
La revisión automática rechazó inicialmente --no-gitignore; tras comprobar el código
instalado, diez exclusiones privadas y el inventario solo de fuentes, autorizó el mismo
comando de AGENTS.md. No se evitó ninguna exclusión. Graphify no modela todas las llamadas
dinámicas: consultas createOAuthFlow y consumeChallenge contrastadas con rg/código.
El índice/cache no se versionan. Extracción AST: cero llamadas/tokens de IA. Consumo real
chat entrada/salida/cache, archivos abiertos y tiempo de localización: N/D.

Referencias oficiales revisadas: [Login Kit Web](https://developers.tiktok.com/docs/en/login-kit-web),
[gestión de tokens](https://developers.tiktok.com/docs/en/login-kit-manage-user-access-tokens).
Web usa cliente confidencial y state; no se trasladó el PKCE específico de Desktop.

## Aceptación posterior al cierre

Al iniciar 7.7, el usuario confirmó login Sandbox, regreso a la vitrina y segundo
acceso conservando la cuenta MIO. La comprobación agregada en DEV encontró una
identidad Sandbox provider_verified, sin mostrar datos personales. Registro:
docs/integracion/aceptacion-7.6.json. Esta aceptación es reportada por el usuario;
no acredita el vínculo OAuth/Webcast ni la prueba integral LIVE. 53a3574 se consolidó
por avance rápido en feature/tiktok-live-integration tras revisión acotada y suite OAuth 5/5.
