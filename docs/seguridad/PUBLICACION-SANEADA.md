# Candidata saneada de MIO

Fecha: 01/12/2026, America/Tegucigalpa. Rama codex/saneamiento-publicacion; worktree C:/Users/Tony_/.codex/worktrees/mio-saneamiento/MIO. Commit inicial saneado 6f288f3, cuyo padre único es origin/main 046e105. Snapshot funcional: 08dd6a4. Los 12 commits originales no se incorporan como ancestros. feature/tiktok-live-integration y antigravity/ux-ui-01 (74858b4), main y los archivos privados DEV originales permanecen intactos. La modificación pendiente de .gitignore se conserva en MIO-DEV y se incorpora ampliada en esta candidata.

## Exclusiones y diferencias

excluded-files.json enumera 1.463 rutas retiradas del árbol respecto de 08dd6a4: 1.459 temporales, dos logs Angular y dos paquetes POC comprimidos. El único fuente bajo tmp/, build_mio_report.py, se conserva en scripts/reports: cambia únicamente la resolución de raíz al worktree propio y la creación del directorio temporal de salida; evita la ruta fija al checkout principal. No se ejecutó el generador.

.gitignore retira la regla heredada punto y añade temporales, índices, secretos, bases, claves, logs, archivos locales, almacenamiento privado y referencias POC. No se borran datos privados del DEV original. Los temporales y cachés antiguos de origin/main siguen alcanzables históricamente; esta operación limpia el árbol actual, no reescribe la historia base.

Las referencias comprimidas no son dependencias de aplicación ni de pruebas; las búsquedas de consumidores no encontraron uso en runtime. Se conserva su procedencia y hashes en el manifiesto, indicando exclusión y derechos sin confirmar. El informe histórico consultable con `git show 8997f607bff283081f21559ba5eb879e7b25b49e:INCREMENTO-7.0.md` corrige la antigua afirmación de saneamiento. scripts/dev/references.cjs escribe ahora exclusivamente en .local/references, deja de incluir una lista nominativa de cuentas y marca sus resultados sin revisión de redistribución; no se ejecutó ni se visitaron las POC originales.

AGENTS.md y PROJECT-STATUS.md sitúan esta tarea en el worktree independiente. El estado funcional anterior completo se conserva en ESTADO-FUNCIONAL-08dd6a4.md. Las demás adiciones son evidencia de seguridad, comparación y licencias. Código comercial, backend/src, backend/server.js, backend/test, frontend/src, configuraciones Angular, manifiestos y lockfiles son idénticos a 08dd6a4. Las evidencias históricas generadas otra vez por las pruebas se restauraron byte a byte; los resultados nuevos van en tests-saneamiento.json.

## Seguridad

La verificación puntual posterior identificó el origen en src/app/pages/login/login.ts, capturado en 3353f83. loginCorreo llama a iniciarSesionSimuladaTikTok y no transmite ni verifica la contraseña. El correo también aparece en tiktok-auth-modal.ts. No hay evidencia de credencial operativa; verificar privadamente la cuenta identificada por ese campo y, si existe o se reutilizó su contraseña, cambiarla e invalidar sesiones. No se intentó iniciar sesión ni se copiaron los valores al informe. Ambas referencias privadas permanecen únicamente en los commits locales originales conservados.

La base origin/main fue cotejada contra seis valores conocidos (configuración privada DEV y par POC) en memoria, además de patrones MongoDB autenticado, claves privadas con cuerpo, tokens GitHub/AWS y JWT. audit-origin-main.json registra 48 commits y 4.024 blobs, sin hallazgos. Se revisaron candidatos de literales/configuración y documentación selectiva; las cuatro capturas nuevas de integración muestran fixtures ficticios. El escaneo por patrones/bytes no es garantía de ausencia absoluta y no hace OCR de todas las imágenes históricas. No se detectó evidencia de un secreto real en la base que active la detención solicitada.

La auditoría anterior de 6f288f3 cubrió 49 commits y 4.247 blobs alcanzables, sin coincidencias detectadas. No se repite en este cierre; se validan únicamente exclusiones, documentación y archivos modificados. No hay archivos privados añadidos, node_modules, índices o artefactos en el árbol candidato. Los índices y bases de pruebas permanecen ignorados.

## Licencias

Ver LICENCIAS.md y dependency-licenses.json: 810 entradas de lockfiles. No se actualizan dependencias. Se conservan avisos Tokio/ws y se añaden los de Sharp/libvips, tres paquetes con texto MIT sin campo de licencia en lockfile y atribuciones CC-BY. Las POC no se redistribuyen. Este inventario no acredita por sí solo derechos de fotografías, recursos y skills de terceros heredados de main; el titular debe confirmar procedencia y redistribución antes de publicación pública.

## Validación

npm run dev:test finalizó correctamente en la candidata: 58 unitarios + 38 registros del wrapper transaccional + 113 internos + 28 de credenciales = 237 Node; 116 Angular. Cero fallos u omisiones. Build aprobado con ocho avisos CSS heredados. Mongo/HTTP locales aislados; OAuth y eventos simulados; no se inició DEV ni se usaron proveedores reales. Detalle en tests-saneamiento.json. Dependencias copiadas del DEV sin modificaciones a origen; versiones instaladas cotejadas con lockfiles.

## Integración posterior de Antigravity

No se aplica ahora. Crear otra rama desde la candidata y revisar solo git diff 08dd6a4 74858b4 (35 rutas de frontend y documentación). Verificar que su padre sigue siendo 08dd6a4 y auditar blobs añadidos/modificados. Después de aprobación, usar git cherry-pick --no-commit 74858b4 en esa rama, revisar diff completo, secretos, licencias, contratos y pruebas/build antes de crear un commit nuevo. Esto no importa sus ancestros. Alternativa: aplicar git diff --binary 08dd6a4 74858b4 mediante git apply --index; ninguna requiere merge ni alterar su worktree.

## Antes de publicar

Repositorio GitHub público, confirmado en la verificación anterior. GitHub Actions: único workflow aplicable pruebas.yml, push y pull_request sin filtro de ramas; ejecuta instalación, pruebas y build, conserva artefacto siete días y no contiene pasos de despliegue.

Configuración del frontend Render comunicada por el usuario en este cierre: Branch main; Auto-Deploy On Commit; PR Previews Off. Se registra como confirmación del usuario, sin acceso ni modificación al panel. No se extrapola al backend. Siguen pendientes backend, deploy hooks/webhooks e integraciones externas; no se activan ni cambian servicios. Los cambios en main podrían desplegar, por eso main permanece intacto.

Pendientes bloqueantes: confirmar/sustituir recursos gráficos y resolver derechos de material heredado que siga alcanzable. Ver RECURSOS-GRAFICOS-PENDIENTES.md. La retirada de skills del árbol no limpia sus ancestros ni autoriza publicarlos. Push solo con pendientes resueltos y aprobación explícita del usuario.

Comando previsto, no ejecutado:

    git -C C:/Users/Tony_/.codex/worktrees/mio-saneamiento/MIO push -u origin codex/saneamiento-publicacion

Sin push, force push, merge, despliegue o modificación de main/producción/POC. Métricas de tokens/cache y tiempo de localización: N/D.

## Cierre definitivo del árbol

Se retiran del seguimiento 1.633 archivos de las skills design-taste-frontend, frontend-ui-engineering y web-design-guidelines, conservados localmente byte a byte e ignorados. Sus tres entradas se retiran de skills-lock.json; el original queda local. Ningún archivo fuente de MIO, imagen, configuración de build, dependencia npm ni workflow cambia respecto de 6f288f3. Se conservan todos los avisos de licencia existentes. Los gráficos se documentan en RECURSOS-GRAFICOS-PENDIENTES.md y UX-BACKLOG.md sin alterar sus referencias. Validaciones dirigidas registradas en validacion-cierre.json; no se repite la regresión aprobada.

## Nueva base tras publicar

Solo después de resolver pendientes, aprobar y publicar, usar origin/codex/saneamiento-publicacion como base común. Crear worktrees separados y ramas nuevas codex/<tarea> y antigravity/<tarea> desde su commit remoto verificado. No cambiar main ni el destino de Render. Mantener los worktrees/ramos antiguos como respaldo, sin fusionarlos.

Para cambios visuales aprobados, comprobar padre y diff de 74858b4, aplicar git cherry-pick --no-commit 74858b4 en una rama nueva desde la base saneada, revisar contenido/licencias/secretos y validar frontend/contratos antes de crear un commit nuevo. No usar merge ni restaurar árboles completos de las ramas antiguas. Comprobar que los 12 commits excluidos siguen sin ser ancestros; resolver conflictos contra el estado saneado. Este traslado no se ejecuta en este cierre.
