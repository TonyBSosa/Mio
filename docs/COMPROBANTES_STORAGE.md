# Configuración de comprobantes privados — incremento 2D

Estado: Storage real validado por el responsable en mio-staging, bucket privado comprobantes: status PASSED, cleanup DELETED y siete comprobaciones satisfactorias. No se repitió la prueba externa. Sigue pendiente validar autorización entre compradores mediante la API de MIO en staging integral. COMMERCE_ENABLED=false; producción no modificada.

## Elección

Se propone Supabase Storage con un bucket privado dedicado. Permite usar almacenamiento de objetos independiente de Render, conservar MongoDB como base del dominio y entregar acceso temporal después de comprobar la propiedad en Express. Un [bucket privado requiere autorización o URL firmada](https://supabase.com/docs/guides/storage/buckets/fundamentals); el frontend no recibe claves del servicio.

No se guardan imágenes en documentos MongoDB ni en el disco de Render. La API usa buffers de memoria limitados para validar y normalizar una imagen antes de subirla; los metadatos de MongoDB conservan su clave privada y su historial. Las URLs firmadas se generan por 60 segundos y no se guardan en la base ([API de firma](https://supabase.com/docs/reference/javascript/storage-from-createsignedurl)).

## Crear el almacenamiento

1. Crear o seleccionar un proyecto Supabase de pruebas, preferentemente dedicado a estos comprobantes. Usar una región cercana al backend y revisar las condiciones del plan antes de contratar recursos.
2. En **Storage → New bucket**, crear `mio-comprobantes-pruebas`. Mantener **Public bucket desactivado**.
3. En las restricciones del bucket, limitar el tamaño a **5 MB** y MIME permitido a **`image/webp`**. La API acepta JPG/PNG/WebP de entrada y los convierte siempre a WebP sin metadatos antes de almacenarlos. Los límites del proyecto no deben ser menores que los del bucket. Ver [creación y restricciones oficiales](https://supabase.com/docs/guides/storage/buckets/creating-buckets).
4. No crear políticas de acceso directo para `anon` o usuarios del navegador. Esta aplicación no usa Supabase Auth: la autorización de comprador/vendedor sigue en Express mediante JWT y MongoDB.
5. Obtener la URL HTTPS del proyecto y una clave **exclusiva de servidor** con acceso administrativo al Storage. La variable del código se llama `SUPABASE_SERVICE_ROLE_KEY`; puede contener la clave heredada `service_role` del proyecto o una clave secreta de servidor compatible con el SDK. Nunca usar una clave publishable/anon para esta integración ni exponer una clave secreta en Angular. Supabase distingue [claves públicas y secretas](https://supabase.com/docs/guides/getting-started/api-keys).

El backend verifica que el bucket siga siendo privado antes de subir, firmar o eliminar archivos. Si es público o no puede verificarlo, falla sin entregar acceso ni afirmar que guardó el comprobante.

## Variables y ejecución local

Usar **Node 22 o superior** para el backend; se verificó con Node 24.14.0. El SDK instalado declara ese mínimo. Conservar la base habitual de desarrollo: para probar reservas/comprobantes usar otra instancia o base aislada con transacciones.

En el archivo privado `backend/.env` del entorno aislado:

```dotenv
NODE_ENV=test
MONGO_URI=mongodb://127.0.0.1:27182/mio_pruebas_piloto?replicaSet=mioPruebas
JWT_SECRET=UN_SECRETO_PROPIO_DEL_ENTORNO
RESERVAS_PRUEBA_HABILITADAS=true
RESERVAS_PRUEBA_VENDEDORES=ID_REAL_DEL_VENDEDOR_DE_PRUEBA
SUPABASE_URL=https://ID-DEL-PROYECTO.supabase.co
SUPABASE_SERVICE_ROLE_KEY=CLAVE_PRIVADA_DEL_SERVIDOR
SUPABASE_COMPROBANTES_BUCKET=mio-comprobantes-pruebas
```

La URL MongoDB de ejemplo exige un replica set ya iniciado; no convierte un standalone ni migra datos. Crear las cuentas de comprador y vendedor en esa base aislada y copiar el ID del vendedor a la lista permitida. No colocar cuentas ni claves reales en archivos versionados. Reiniciar la API después de cambiar variables. El frontend conserva su URL de API, sin configuración de Supabase ni claves nuevas.

Instalar con `npm ci` desde `backend` para que sharp instale el binario apropiado al sistema. El paquete de backend y el lockfile incluyen multer, sharp y el SDK Supabase. No copiar `node_modules` de Windows a Render/Linux.

## Render / Atlas y ejecución sin tráfico

La implementación no abre confirmaciones ni pagos en producción automáticamente. Para una futura validación desplegada, preparar primero un servicio **de pruebas**, base Atlas `mio_pruebas_*` y bucket de pruebas; configurar las tres variables Supabase solo en el backend. Atlas debe permitir las conexiones de ese servicio y soportar transacciones. Mantener separadas claves, cuentas y bases de producción.

`npm run reservas:expirar` procesa vencimientos y luego limpia cargas fallidas. Debe ejecutarse periódicamente desde un proceso externo si se requiere hacerlo sin tráfico. Usar el mismo entorno aislado y variables privadas. No se creó un cron ni se publicó el servicio en esta entrega.

Una carga en curso tiene una concesión máxima de 2 minutos y no pausa el vencimiento de la reserva. Las cargas abandonadas pasan a fallidas. La limpieza elimina objetos de esas cargas de forma idempotente y repite los intentos en ejecuciones posteriores, para cubrir una carga remota que terminó tarde tras un timeout. Conserva los metadatos de auditoría; no elimina comprobantes recibidos, aprobados o rechazados.

## Prueba real pendiente antes de habilitar uso habitual

Con imágenes ficticias, comprobar carga y vista previa, recepción, acceso privado del comprador y vendedor, rechazo de cuenta ajena, URL firmada vencida y fallo si el bucket se vuelve público. Aprobar un pago de prueba y comprobar un solo pedido/totales, rechazar y reenviar dentro de 24 horas, verificar expiración al finalizar la corrección y ejecutar el barrido externo. Registrar los resultados sin publicar archivos, claves o URLs firmadas.

La prueba aislada de Storage real ya fue satisfactoria; este recorrido integral de API sigue pendiente y producción no se habilitó. La integración requiere ese cierre operativo y una decisión explícita sobre activación, retención de comprobantes y recuperación de errores. No se implementaron conexión bancaria, OCR, pasarela, correos ni fotografías de chat/live.


## Ejecutor manual aislado de Storage real (procedimiento vigente)

Plantilla versionable sin credenciales: backend/supabase-staging.env.example.
Copiar manualmente a .local/supabase-staging.env y completar exclusivamente la
Project URL, referencia de 20 caracteres y sb_secret_ del proyecto mio-staging.
El archivo privado está ignorado por Git; no copiar el entorno de producción.
Mantener NODE_ENV=test, COMMERCE_ENABLED=false y bucket comprobantes. No incluir
MONGO_URI, JWT_SECRET ni MIO_DEV_PROFILE; también se rechazan si vienen heredadas.

Desde la raíz del worktree, ejecutar solo cuando se autorice la conexión real:

```powershell
node --env-file=.local/supabase-staging.env backend/src/scripts/probarStorageSupabase.js --run-staging
```

El ejecutor no carga dotenv, servidor, adaptadores DEV, servicios comerciales ni
MongoDB. Genera una imagen ficticia en memoria y la normaliza con el validador
existente a WebP. No acepta archivos ni rutas de usuario. Proyecto/bucket quedan
acotados por configuración y las tres partes de la clave son identificadores
sintéticos aleatorios, sin registros Mongo. No cambia la privacidad del bucket.

Reutiliza el adaptador existente para subir, firmar y eliminar. Verifica bucket
privado, rechazo de acceso público, descarga firmada con hash idéntico, espera
65 segundos y rechazo de URL vencida; una URL nueva debe seguir leyendo el mismo
objeto. El error controlado consulta un nombre aleatorio de bucket inexistente
en el mismo proyecto, sin crearlo ni escribir en él. Finalmente elimina solo
el objeto de su ejecución y confirma ausencia por listado autorizado del SDK,
sin depender de caché de URLs firmadas. Nunca imprime claves, tokens, URLs ni
errores crudos. Las solicitudes tienen timeout de 15 segundos.

La prueba dura al menos 65 segundos más la red. PASSED y cleanup=DELETED indican
éxito; cualquier fallo deja código de salida 1. Si falla la limpieza, cleanup=PENDING
incluye solo la referencia sintética para borrado manual en staging. Ctrl+C intenta
limpiar; una terminación forzada del proceso puede impedirlo, por lo que la ruta
sintética también se muestra al inicio. No hay borrados masivos ni reintentos ciegos.

Verificación local realizada: node --test backend/test/supabase-staging.test.js
backend/test/comprobante-imagen-storage.test.js; 11 aprobadas, cero fallos/omisiones,
red y espera simuladas. No equivale a validar permisos entre usuarios de MIO; eso
requiere una prueba posterior de API con Mongo aislado y cuentas ficticias.

## Evidencia externa confirmada (03/12/2026)

Fuente: confirmación del responsable en este chat, después de ejecutar manualmente
el ejecutor con su configuración privada de mio-staging / comprobantes.
Resultado comunicado: status=PASSED, cleanup=DELETED, siete comprobaciones aprobadas:

1. privacidad_y_carga: bucket privado y carga de imagen ficticia.
2. acceso_publico_rechazado: objeto inaccesible mediante URL pública.
3. url_firmada_y_contenido: descarga autorizada con contenido idéntico.
4. url_vencida_rechazada: enlace anterior rechazado después de la espera.
5. objeto_existe_con_url_nueva: renovación permite descargar el mismo objeto.
6. error_controlado: fallo de almacenamiento gestionado sin revelar secretos.
7. eliminacion_confirmada: archivo ficticio eliminado y ausencia comprobada.

No se registran credenciales, URLs firmadas, tokens ni archivos privados.
No se volvió a ejecutar la prueba real ni las pruebas locales para este registro.
COMMERCE_ENABLED permanece false. La clave administrativa de Supabase no prueba
la autorización entre compradores: queda pendiente probar propietario autorizado
y rechazo de otro comprador mediante la API de MIO, con Mongo aislado, cuentas
ficticias y bucket privado, durante las pruebas integrales de staging.
