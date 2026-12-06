# MIO — UX/UI 02: Página pública y centro de ayuda

- **Rama**: `antigravity/ux-ui-02` (worktree independiente sobre `develop` + cherry-pick de `UX/UI 01`).
- **Alcance**: Exclusivamente presentación Angular (`frontend/`). Cero cambios en backend, autenticación, seguridad o reglas comerciales.

## Implementado

1. **Página de bienvenida (`/bienvenida`)**:
   - Identidad visual de MIO conservada, con ilustración propia HTML/CSS de ejemplo (sin fotografías externas).
   - Secciones para vendedores y compradores diferenciando funciones **Operativas** y **Experimentales** (`Cabina Live` / compra en Live), aclarando que MIO no procesa pagos.
   - Sección «Cómo funciona MIO» en 4 pasos por audiencia y acordeón nativo (`<details>`) de Preguntas frecuentes destacadas.
2. **Centro de ayuda (`/ayuda` y `/ayuda/:slug`)**:
   - Buscador en tiempo real sin distinción de acentos y filtros por 6 categorías (`Primeros pasos`, `Vendedores`, `Compradores`, `Pedidos y pagos`, `Live (experimental)`, `Cuenta y acceso`).
   - 10 tutoriales paso a paso con enlaces directos a las rutas reales y 10 preguntas frecuentes.
3. **Guía de bienvenida (`mio-guia-bienvenida`)**:
   - Lista interactiva de primeros pasos integrada en `/dashboard` (vendedor) y `/cliente/inicio` (comprador), con progreso persistido localmente en `localStorage` y opción de ocultar/mostrar.
4. **Header y Footer profesional (`app.html`, `styles.css`)**:
   - Acceso a `Ayuda` en la barra pública y en el área de comprador.
   - Footer estructurado en 3 columnas (`Plataforma`, `Soporte y ayuda`, `Legal`) con navegación, soporte y enlaces a Términos y Privacidad, manteniendo el aviso honesto sobre contacto formal pendiente de confirmación del titular.
5. **Sustitución de recursos gráficos (`docs/seguridad/RECURSOS-GRAFICOS-PENDIENTES.md`)**:
   - Retiradas las 3 fotografías sin procedencia acreditada (`frontend/public/imagens/*.jpg`), reemplazadas por ilustración propia HTML/CSS en `/bienvenida`.
   - Sustituido `frontend/public/favicon.ico` por íconos propios originales de MIO (`favicon.svg` + `favicon.ico` generados localmente).

## Dependencias funcionales documentadas para Codex

1. **Canal oficial de contacto y soporte MIO**: Publicar correo/canal oficial de soporte en el footer, Centro de ayuda y páginas legales una vez que el titular confirme los datos formales.
2. **Progreso de onboarding en servidor (opcional futuro)**: Hoy `mio-guia-bienvenida` guarda el avance en `localStorage` por dispositivo; si se requiere sincronización multi-dispositivo, Codex deberá exponer un campo de preferencias de onboarding en el perfil de usuario.

## Validación

- `npm --prefix frontend test -- --watch=false`: **19 archivos, 122 pruebas en verde**.
- `npm --prefix frontend run build`: **Exitoso (`exit code 0`)**.
- Validación visual en `1440×900` y `375×812` sin imágenes rotas ni errores en consola en las rutas públicas y de ayuda.
