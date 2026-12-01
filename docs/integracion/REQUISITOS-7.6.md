# Requisitos de 7.6 — autenticación real del comprador (sin implementar)

7.5 mantiene login convencional, DTO sanitizados, carrito existente y una verificación
de fixtures exclusivamente privada. No hay Login Kit real nuevo ni apertura de túnel.

Antes de habilitar autenticación real:

1. Revisar/consolidar 7.5 con autorización y revisar los avisos Angular de ejecución,
   dependencias de herramientas y condiciones operativas del entorno público.
2. Instalar un adaptador oficial OAuth en backend con state/CSRF, cookies/sesiones,
   proxy/origen, redirect exacto, duración y manejo seguro de tokens. No reutilizar
   la autenticación por handle del prototipo ni exponer un verificador simulado.
3. Identidad global MIO por ID interno; Open ID con namespace de app y Union ID solo
   cuando corresponda. No inferir correspondencia con Webcast User ID por username.
4. Definir evidencia autorizada para vínculo inicial, cambios/reutilización de username,
   revocación, contradicciones y propagación entre contextos. La prueba privada de
   ana.demo no valida esa correspondencia ni una cuenta TikTok real.
5. Mantener los filtros de propiedad 7.1/7.3, cuenta global, límites de contexto,
   reservas sin cuenta previa y ausencia de teléfono obligatorio antes de solicitar.
6. Asistencia con vendedor exclusivamente propio, evidencia verificable y auditoría;
   WhatsApp/folio/username no constituyen titularidad. No revelar reservas candidatas.
7. Pruebas reales limitadas, autorizadas y separadas de las simulaciones, sin exponer
   secretos en frontend, URLs, logs o repositorio. Resolver licencia y condiciones
   antes de cualquier uso comercial del conector no oficial.

Contratos conservados:

- `GET /api/public/catalogo/:vendedorId`: proyección pública por política, sin emisores.
- `GET .../qr`: URL canónica configurada, no un enlace de autenticación ni reclamación.
- `GET /api/carrito`: compras exclusivamente propias y verificadas, agrupadas por vendedor.
- `POST /api/carrito/revisar`: `{vendedorId,reservaIds}`, total autoritativo de backend.
- `POST /api/carrito/confirmar` y `/cancelar`: contratos 7.3; no precios/cantidades del cliente.
- Comprobantes por pieza y Pedido pagado existentes; no pasarela o comprobante agrupado.
- Vitrina con actualización pública controlada; ninguna autorización a salas privadas.

El botón TikTok seguirá deshabilitado hasta que el adaptador y su seguridad se validen.
No hay autorización implícita para despliegue o integración comercial.
