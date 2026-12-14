# Informe independiente para Codex — UX/UI 04C.3 (Exploración de tiendas)

Fecha: 2026-12-13  
Rama de trabajo: `antigravity/ux-ui-04` (`D:/VANGUARDIA/MIO-UX-UI-04`)  
Alcance: hallazgos funcionales, de rutas y de DTO público detectados durante la auditoría de exploración de tiendas (`04C.3`), sin modificaciones a backend, guards, autenticación ni contratos de API.

---

## 1. Estado actual verificado en código

1. **Endpoints públicos ya operativos sin sesión (`backend/src/routes/explorarPublicoRoutes.js` y `backend/src/expressApp.js`):**
   - `GET /api/public/explorar/vendedores`
   - `GET /api/public/explorar/eventos`
   - `GET /api/public/explorar/buscar?texto=...`
   Estos tres endpoints no exigen sesión ni token.

2. **Restricción de ruta en frontend (`frontend/src/app/app.routes.ts`):**
   - `/cliente/inicio` (`InicioCliente`) está protegida con `canActivate: [accesoRol]` y `data: { roles: ['cliente'] }`, por lo que cualquier visitante anónimo que pulsa «Explorar tiendas» es redirigido a `/login`.
   - `/tiendas` no existe en `app.routes.ts` y devuelve pantalla 404.
   - `/catalogo/:vendedorId` sí es pública sin iniciar sesión.

3. **Campos expuestos por `formatearPerfil` (`backend/src/services/explorarPublicoService.js`):**
   - Campos actuales: `vendedorId`, `nombrePublico`, `descripcion`, `facebook`, `instagram`, `tiktok`, `whatsapp` (solo si `mostrarWhatsApp !== false`) y `enlaceLive`.
   - Campos **ausentes**: fotografía de portada o logotipo de tienda, categoría comercial o conteo de artículos disponibles.

---

## 2. Requisitos sugeridos para revisión de Codex

1. **Acceso público a la exploración de tiendas:**
   - Definir si `/tiendas` (o `/explorar`) debe habilitarse como ruta pública sin `accesoRol` consumiendo `/api/public/explorar/*`, manteniendo `/cliente/inicio` para el espacio autenticado del comprador o redirigiendo de forma coherente.
2. **Enriquecimiento visual controlado del DTO público (`GET /api/public/explorar/vendedores` y `buscar`):**
   - Para dar protagonismo fotográfico real a cada comercio sin inventar datos en el frontend, evaluar incluir en `formatearPerfil`:
     - Imagen de portada o avatar público del perfil comercial (validada/sanitizada).
     - Conteo público de piezas disponibles (opcional) y/o categorías derivadas de piezas activas visibles.
3. **Recordatorio previo de `04B/04C` (`GET /api/auth/role-policy`):**
   - Evaluar que `networkStateInterceptor` no bloquee páginas públicas (`/bienvenida`, `/ayuda`, `/catalogo/:vendedorId`) con la pantalla de «MIO necesita conexión a Internet» si falla la consulta opcional de política de roles.
