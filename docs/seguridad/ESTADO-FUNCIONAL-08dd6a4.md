# Estado compacto de MIO-DEV

Actualizado: 01/12/2026, America/Tegucigalpa.
Raíz: C:/Users/Tony_/.codex/worktrees/mio-dev/MIO.
Rama central local: feature/tiktok-live-integration. Commit actual: git log -1.
7.7 (1f927b5 + 86494d3), 7.7.1 (79a3f07) y cierre consolidados por fast-forward local.
7.6 (53a3574) ya aceptado. Sin main, push, producción, POC ni incremento 8.

## Base funcional
Tokio 0.2.2 exacto/MIT instalado; captura externa apagada y sin vía permitida validada.
Cabina conserva simulador, protocolo CONTROLADO y gestión manual. Reservas sin registro
previo; perfil vendedor manual/automático y reclamación 12/24/48h (default manual/24h).
Solo detección clara+stock acepta automáticamente, con la misma transacción de inventario.
Ambiguas quedan manuales. Configurar no altera pendientes ni reservas anteriores.
reclamableHasta=min(aceptación+horas,venceEn comercial); vencer reclamación no libera stock.

Usuario MIO permanente, openId OAuth y Webcast ID string son distintos. OAuth actualiza
username/historial sin transferir compras. Mis compras localiza automáticamente coincidencias
provisionales durante/después del LIVE, sin pedir username ni revelar reservas privadas.
Solo vínculos verificados autorizan acceso. Sujeto estable probado se reutiliza sin desafío;
primer vínculo requiere prueba excepcional o revisión independiente del vendedor.
No vincular globalmente por username/fecha. LIVE finalizado conserva acceso propio/historial.

Gestión tradicional sin cuenta: cancelación con historial o registro explícito de cobro
externo, Cliente por emisor, pedido único y entrega desde Pedidos. Reserva, confirmación
del comprador, pago y entrega independientes. Fechas UTC, interfaz en zona del navegador.

## Aceptación personal y auditoría de cierre
Usuario reporta satisfactorios: reservas automáticas, sobreventas, múltiples reservas,
OAuth REAL TikTok Sandbox, recuperación, persistencia, cancelación, cobro FICTICIO y entrega.
No se realizó ni se declara prueba LIVE real. Aceptación reportada registrada en audit-7.7.1.json.

SellerB: emisor._id interno distinto, pero EXACTAMENTE mismo sujeto CONTROLADO que sellerA
(plataforma controlled / namespace webcast-controlled / externalId), no ID Webcast distinto.
Prueba previa verified_challenge (01/12 03:46 UTC) con auditoría coincidente; sellerB reutilizó
known_stable_subject (01/12 14:42 UTC), referencia TitularEmisor del mismo comprador OAuth.
No autorizó por username. Arrastre del sujeto ficticio anterior: no demuestra un vínculo nuevo.
Fixtures simulados tienen otro sujeto/cuenta; no aparecen en filtro del comprador OAuth.

Auditoría REAL DEV solo lectura: 17 solicitudes/reservas, 31 productos, 7 pedidos,
9 emisores, 7 confirmaciones; cero inconsistencias de stock, referencias, precios, totales,
titularidad o aislamiento en sellerA/sellerB. SellerB finalizado formalmente: una reserva
cancelada y otra pagada por cobro tradicional ficticio con pedido entregado; ambas recuperables
como historial propio, sin terceros. Sin reparaciones ni escrituras en los datos manuales.

## Pruebas y responsabilidades
Dirigidas aprobadas: 18 subcasos 7.7.1, incluidos mismo username/ID distinto entre vendedores
sin acceso y mismo sujeto probado recuperando solo lo propio tras cierre formal.
Regresión: 237 registros Node (58+38+113+28), 116 Angular, cero fallos/omisiones; build
aprobado con ocho avisos CSS heredados. Mongo/HTTP aislados REALES; eventos/OAuth MOCK.
Reportes en docs/integracion/{audit,tests,deferred-flow,academic-flow}-7.7.1.json.
Sin cambios funcionales ni archivos Angular; solo pruebas y documentación de cierre.

Codex: lógica, arquitectura, backend, integraciones, seguridad y pruebas.
Antigravity: diseño, UX/UI y presentación frontend. UX-BACKLOG.md detalla componentes,
contratos y dependencias de API/lógica que necesitan coordinación posterior.
Graphify AST local actualizado y hashes verificados: 258 archivos; privados excluidos.
AST sin IA; métricas entrada/salida/cache/archivos/tiempo N/D.

## Operación y siguientes límites
DEV activo en http://127.0.0.1:4207; perfil privado de demo/OAuth conservado, defaults apagados.
Consultar dev:status y dev:oauth:status para vigencia; no renovar ni ampliar sin autorización.
Guion manual histórico: `git show 8997f607bff283081f21559ba5eb879e7b25b49e:INCREMENTO-7.7.1.md`; repetir aislado: npm run dev:smoke:academic.
No dev:reset ni borrar vínculos: nuevo comprador de ensayo usa nuevo ID ficticio.
Propuesta remota 7.7 pendiente. No captura externa, ampliar ngrok, contratar, firmador ni incremento 8.
