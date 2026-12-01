# Propuesta del incremento 7.1 — pendiente de aprobación

7.0 prepara únicamente entorno, guardas, flags, referencias, contratos y línea base. No comienza la integración de identidad, carrito, conectores ni modelos.

## Alcance recomendado

Primer PR: contratos tipados/validación y diseño de identidad global compatible con el usuario existente. Elegir antes de migrar cómo representar cuenta externa, emisor sin cuenta y asociación auditada. No integrar las POC completas ni conectar a TikTok.

Archivos a evaluar: `backend/src/models/users.js`, `clientes.js`, `solicitudApartado.js`; `authService.js`, `authMiddleware.js`, política de verificación y revocación; interfaces de `frontend/src/app/services/auth.service.ts`. Los cambios efectivos requieren una propuesta adicional, revisión y pruebas.

Decisiones previas: credenciales locales condicionales e índice parcial de email; identidad externa con namespace; diferencia entre cuenta global y contacto por tienda; permisos para asociación después de reservar; compatibilidad del comprador histórico y de su aceptación legal. No fusionar por username, teléfono o correo no verificado.

## Secuencia futura

1. Rama secundaria `codex/incremento-7-1-identidad` desde `feature/tiktok-live-integration`.
2. Contratos e invariantes con fixtures; flags siguen apagados.
3. Diseño de migración aditiva/reversible sobre una copia ficticia, sin tocar producción.
4. Pruebas de cuenta previa, conflicto de identidad, acceso cruzado y revocación.
5. PR contra la rama central y revisión. No merge a main ni push/despliegue implícitos.

Después: inventario único, solicitudes/reservas y carrito, Cabina con simulación, presentación de Antigravity, OAuth integrado y finalmente un ensayo externo limitado tras resolver licencia/condiciones y evidencia de identidad. Las modalidades de catálogo se aplicarán en backend; no se consideran terminadas por existir una maqueta.

## Bloqueos que continúan

- Conector no oficial sin autorización comercial: licencia instalada AGPLv3 con permisos/excepciones y exclusión de determinados usos SaaS/servicios de red. No se instala en este worktree ni se habilita mediante un flag.
- Condiciones de TikTok/Euler, cuotas, costos y aprobación de Login Kit para producción pendientes.
- No existe una correspondencia oficial demostrada entre Open ID/Union ID y Webcast User ID. El desafío de la POC es experimental.
- Aprobación de la política de revisión de comprobantes y evolución de pedido acumulativo.
- Referencias saneadas de las POC no sustituyen la coordinación de entrega con Antigravity.
