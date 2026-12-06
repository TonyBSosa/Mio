# Corrección de guardas DEV en GitHub Actions

Base: develop 1b977d2. Fallo original: Pruebas MIO #8, https://github.com/TonyBSosa/Mio/actions/runs/46759630333 (Linux, Node 24.22.3).

## Causa

backend/test/dev-environment.test.js ejecutaba backend/server.js desde el checkout real y exigía el mensaje Worktree MIO-DEV. En un worktree Git, .git es un archivo; actions/checkout crea un directorio .git. Por ello la guarda no se activaba en Actions, dotenv continuaba y la ausencia de JWT_SECRET producía Configura MONGO_URI y JWT_SECRET. El subproceso heredaba process.env; el resultado podía variar por credenciales, NODE_OPTIONS o configuración del host.

La segunda prueba también dependía del host: validate llamaba a worktree sobre el checkout real y rechazaba el directorio .git de CI. Al usar un fixture worktree en Linux, además habría fallado realpathSync sobre D:/VANGUARDIA/MIO, ruta exclusiva de la instalación Windows. No era un problema de credenciales faltantes del repositorio ni requería añadir secretos a Actions.

## Corrección

Se mantienen los tres casos originales y se añaden dos. Los fixtures temporales copian el código bajo prueba y representan .git archivo, directorio y ausente, independientemente del checkout que ejecuta el runner. Los hijos usan entorno permitido mínimo, sin .env privado, JWT/Mongo heredados ni NODE_OPTIONS; arrancan desde otro cwd. No requieren instalar herramientas, acceder a proveedores o modificar worktrees ajenos.

Dependencias centinela verifican que un worktree rechaza la entrada normal antes de dotenv y antes de aplicación/DB, con y sin variables ficticias. Checkouts normales sin credenciales deben fallar por configuración antes de importar aplicación/DB. Se adelanta esa comprobación en server.js; el rechazo de worktree sigue siendo el primer paso.

La configuración DEV sigue exigiendo .git archivo y rechaza checkout normal o sin Git antes de escribir perfiles. Conserva la protección del checkout principal cuando la ruta Windows existe; no exige que esa instalación exista en Linux. No se alteran reglas comerciales, flags, identidad, datos o despliegues.

## Validación

Cinco dirigidas aprobadas: node --test backend/test/dev-environment.test.js. También aprobadas desde una copia con .git directorio, CI=true y NODE_ENV=test, sin credenciales/configuración privada. Sintaxis Node y git diff --check aprobados.

Regresión local completa: npm run dev:test. Resultado y métricas en seguridad/tests-ci-guardas-dev.json. Mongo/HTTP aislados reales, OAuth/eventos simulados; sin servicios de producción o datos del DEV original. Los reportes históricos reescritos por el wrapper se conservan intactos; solo el nuevo resumen va al archivo de esta corrección.

No se elimina, salta o desactiva ninguna prueba ni se modifica el workflow para ocultar fallos. El workflow heredado omite suites Mongo cuando no recibe sus variables de infraestructura; no se amplía ni modifica esa política en esta corrección. La regresión local sí ejecuta todas esas suites sin omisiones.

Tras el push autorizado a develop, verificar el run del SHA exacto hasta su conclusión: https://github.com/TonyBSosa/Mio/actions?query=branch%3Adevelop. Actions ejecuta pruebas/build y no despliega. Main, producción, POC y Antigravity no se modifican. Métricas de tokens/cache y tiempo de localización: N/D.
