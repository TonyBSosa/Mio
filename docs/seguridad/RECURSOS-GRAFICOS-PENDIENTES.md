# Recursos gráficos pendientes de redistribución

02/12/2026. Responsable: Antigravity (`antigravity/ux-ui-02`). Estado: sustituciones de UX/UI 02 integradas en develop por solicitud explícita de integración y push del titular el 02/12/2026.

| Recurso anterior | Consumidor | Resolución aplicada en `antigravity/ux-ui-02` |
|---|---|---|
| frontend/public/imagens/Bienvenida.jpg | frontend/src/app/pages/bienvenida/bienvenida.html | Retirada del árbol; sustituida por ilustración propia HTML/CSS de MIO |
| frontend/public/imagens/catalogo-estudio.jpg | frontend/src/app/pages/bienvenida/bienvenida.html | Retirada del árbol; sustituida por ilustración propia HTML/CSS de MIO |
| frontend/public/imagens/vitrina-productos.jpg | frontend/src/app/pages/bienvenida/bienvenida.html | Retirada del árbol; sustituida por ilustración propia HTML/CSS de MIO |
| frontend/public/favicon.ico | frontend/src/index.html | Sustituido por `favicon.svg` y `favicon.ico` originales generados para MIO |

Las fotografías retiradas ya no tienen consumidores en frontend/src ni frontend/public. UX-UI-02.md declara la creación propia de las sustituciones; no se acredita licencia sobre los recursos anteriores. La solicitud actual autoriza integrar y publicar esta entrega tras pruebas satisfactorias. Se conserva la validación visual documentada por Antigravity; este cierre verifica referencias, pruebas y build.

Las tres skills sin licencia local acreditada (design-taste-frontend, frontend-ui-engineering, web-design-guidelines) quedan solo locales e ignoradas. No son dependencias de runtime/build. frontend-design y ui-taste conservan sus licencias Apache-2.0 y NOTICE existente. No se eliminó ningún aviso de licencia rastreado.

Retirar archivos del árbol no elimina sus versiones de origin/main ni de commits anteriores de la candidata. La rama conserva ese historial por diseño; se debe acreditar el derecho sobre lo que se publicaría, o acordar por separado otra estrategia de historia/base. No se autoriza reescritura ni se da el pendiente por resuelto mediante .gitignore.
