# Recursos gráficos pendientes de redistribución

02/12/2026. Responsable: Antigravity (`antigravity/ux-ui-02`). Estado: SUSTITUIDO EN RAMA UX/UI 02 por recursos propios de MIO (pendiente revisión del titular antes del push a `origin`).

| Recurso anterior | Consumidor | Resolución aplicada en `antigravity/ux-ui-02` |
|---|---|---|
| frontend/public/imagens/Bienvenida.jpg | frontend/src/app/pages/bienvenida/bienvenida.html | Retirada del árbol; sustituida por ilustración propia HTML/CSS de MIO |
| frontend/public/imagens/catalogo-estudio.jpg | frontend/src/app/pages/bienvenida/bienvenida.html | Retirada del árbol; sustituida por ilustración propia HTML/CSS de MIO |
| frontend/public/imagens/vitrina-productos.jpg | frontend/src/app/pages/bienvenida/bienvenida.html | Retirada del árbol; sustituida por ilustración propia HTML/CSS de MIO |
| frontend/public/favicon.ico | frontend/src/index.html | Sustituido por `favicon.svg` y `favicon.ico` originales generados para MIO |

No son necesarios para la lógica comercial; sí están referenciados visualmente. Se conservan sin cambios en este cierre para no producir imágenes rotas. No se afirma que se puedan redistribuir. Antigravity debe registrar evidencia de procedencia y condiciones, incluido crédito exigido, o preparar una sustitución sin enlaces rotos y con revisión visual. La aceptación debe ser explícita antes del push.

Las tres skills sin licencia local acreditada (design-taste-frontend, frontend-ui-engineering, web-design-guidelines) quedan solo locales e ignoradas. No son dependencias de runtime/build. frontend-design y ui-taste conservan sus licencias Apache-2.0 y NOTICE existente. No se eliminó ningún aviso de licencia rastreado.

Retirar archivos del árbol no elimina sus versiones de origin/main ni de commits anteriores de la candidata. La rama conserva ese historial por diseño; se debe acreditar el derecho sobre lo que se publicaría, o acordar por separado otra estrategia de historia/base. No se autoriza reescritura ni se da el pendiente por resuelto mediante .gitignore.
