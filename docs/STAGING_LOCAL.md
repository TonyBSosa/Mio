# Staging local: recorrido comercial

## Alcance

Habilitación autorizada exclusivamente para el arranque local de saneamiento mediante `backend/src/scripts/iniciarStaging.js --start-staging`.

El proceso queda configurado con `NODE_ENV=production` y `COMMERCE_ENABLED=true`: son los valores que exige la política comercial existente. Esto no conecta producción. Se mantiene la comprobación explícita de la base `mio_staging`, host Atlas coincidente, URI validada, API vinculada a `127.0.0.1:3000`, autoIndex/autoCreate deshabilitados y configuración privada separada del perfil DEV.

El correo en ese modo exige HTTPS; por eso `APP_URL` y CORS quedan limitados a `https://localhost:4200`. No se relajó esa validación para aceptar HTTP. Los validadores administrativos de Mongo y Storage siguen usando sus propias guardas aisladas; solo se reutilizan sus validadores de configuración, no sus operaciones de inicialización o prueba.

Se conservan el proyecto Supabase de `.local/supabase-staging.env`, el bucket `comprobantes`, su verificación de privacidad, las URLs firmadas y las validaciones de imagen/titularidad. No hay almacenamiento simulado ni una nueva ruta de carga. Brevo conserva la configuración privada existente.

Experimentales apagados: captura Live `off`, detección de compras, login TikTok, linking, carrito experimental y política de catálogo Live deshabilitados. El carrito convencional utiliza la habilitación comercial existente. Autoservicio multirrol y reservas de prueba también permanecen apagados.

## Reiniciar

Los procesos que ya estaban ejecutándose conservan la configuración anterior hasta reiniciarlos. No se reiniciaron automáticamente durante este cambio.

Detén primero las instancias anteriores de API 3000 y Angular 4200 con Ctrl+C en sus terminales. Si estaban ocultas, identifica sus PID y comprueba el comando de cada proceso antes de detenerlo:

```powershell
Get-NetTCPConnection -State Listen -LocalPort 3000,4200 | Select-Object LocalAddress,LocalPort,OwningProcess
Get-CimInstance Win32_Process -Filter 'ProcessId = PID_A_REVISAR' | Select-Object ProcessId,CommandLine
```

Sustituye `PID_A_REVISAR` por el número mostrado. Detén exclusivamente la instancia de `iniciarStaging.js --start-staging` y el `ng serve` de este worktree; no cierres otros servicios ni el perfil DEV 4207/3007.

En una terminal PowerShell, inicia la API:

```powershell
Set-Location 'C:\Users\Tony_\.codex\worktrees\mio-saneamiento\MIO'
node backend/src/scripts/iniciarStaging.js --start-staging
```

En otra terminal PowerShell, inicia la interfaz HTTPS con el CLI ya instalado:

```powershell
Set-Location 'C:\Users\Tony_\.codex\worktrees\mio-saneamiento\MIO'
npm --prefix frontend start -- --host 127.0.0.1 --port 4200 --ssl
```

Abre **https://localhost:4200** (no la URL HTTP anterior). Si necesitas un certificado HTTPS local de confianza, el mismo CLI admite `--ssl-cert RUTA_CERTIFICADO --ssl-key RUTA_CLAVE`; no deshabilites la validación de seguridad del navegador ni publiques la clave.

La API debe anunciar «comercio habilitado solo en mio_staging; experimentos apagados». Si el puerto ya está ocupado o la configuración no coincide, el arranque falla; no se anuncia éxito ni se cambia de destino automáticamente. La clave de sesión existente se conserva. HTTP y HTTPS son orígenes diferentes: inicia sesión nuevamente en la interfaz HTTPS.

## Recorrido desde la interfaz

1. Cancela desde «Mis apartados» la solicitud anterior creada con comercio apagado (o recházala como vendedor). Después crea una solicitud nueva sobre una pieza disponible. Las anteriores no reciben retrospectivamente la marca comercial y no se migran.
2. Como vendedor, confirma la nueva reserva.
3. Como comprador, abre «Mi bolsa y mis compras», selecciona la reserva y confirma la compra. Esto registra intención de compra; no ejecuta un cobro automático.
4. En pendientes de pago, envía un comprobante real de prueba desde la interfaz. Se usa el bucket privado de Supabase ya configurado.
5. Como vendedor, revisa y aprueba el comprobante. El flujo existente valida propiedad y estado, registra la aprobación y genera/vincula el pedido dentro de su transacción.

Usa cuentas locales verificadas de staging y archivos de prueba. No utilices edición manual de documentos para saltar marcas comerciales, validaciones de identidad o transacciones.

## Validación realizada

```powershell
node --test backend/test/staging-start.test.js backend/test/comercio-policy.test.js
```

Seis pruebas aprobadas; cero fallos u omisiones. Se comprueban aislamiento de configuración, rechazo de la base productiva y host distinto, proveedores inválidos, experimentos apagados, puerto ocupado, proceso persistente y guardas comerciales existentes. No se ejecutaron regresiones completas, no se desarrollaron herramientas nuevas y no se ejecutó este recorrido contra Atlas/Supabase. La validación manual desde la interfaz queda a cargo del responsable.

Main, Render, configuración de producción, lógica comercial y controles de seguridad permanecen sin cambios.
