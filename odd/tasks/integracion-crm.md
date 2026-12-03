# Integración SIS (proyecto/) ↔ CRM (inf513-proyecto2)

Ramas: `feat/019-integracion-crm` (SIS), `integracion-proyecto` (CRM, sin push). Entrega: ask-on-risk. Tests SIS: `php artisan test`; CRM: sin tests versionados.

## Specs

`specs/019-integracion-crm/spec.md` (RF-01..RF-22, CA-01..CA-14). Es la fuente; no se duplica aquí.

## Tasks

- [x] T0 Spec aprobada, C-01..C-03 resueltas con la propuesta
- [x] T1 SIS: precio por módulo en la API (RF-01, RF-02) — inline; RED→GREEN, 29 tests CRM verdes. Base: 6 fallas previas (PagosStripeReady 2, PrecioModuloSuelto 1, Transversales 3)
- [x] T2 SIS: recibir y mostrar compras pendientes (RF-07..RF-09) — inline; RED→GREEN, suite 488 verdes + 6 fallas previas, build ok; pantalla sin revisar en navegador
- [x] T3 CRM: catálogo desde el SIS (RF-03..RF-05, RF-11) — inline; CRM 0b4e0eb
- [x] T4 CRM: envío al convertir y reintento (RF-06, RF-10, RF-11) — inline; CRM 0b4e0eb
- [x] T5 Punta a punta con SIS temporal (SQLite, puerto 8002): CA-01..CA-04 y CA-06 observados; CA-05 por test del SIS
- [x] T6 SIS: recibir y listar clientes del CRM (RF-15..RF-17) — inline; RED→GREEN (5 tests), suite 493 verdes + 6 fallas previas, build ok
- [x] T7 CRM: enviar prospectos al SIS (RF-12..RF-14) — inline; 16 enviados dos veces sin duplicar, SIS caído avisa, cambio de prospecto llega
- [x] T8 SIS: guardar y mostrar total, pagado y saldo (RF-20, RF-21) — inline; RED→GREEN (3 tests)
- [x] T9 CRM: enviar y reenviar el saldo (RF-18, RF-19, RF-22) — inline; orden 900 Bs contra SIS temporal: saldo 600 y luego 300 sin duplicar, CRM revertido

## Log

- L1 (2026-12-03), pedido: «dime el proyecto de inf513-poryecto2 tiene api para como conectar o pasar lo que son los datos del los usarios que tienen hacia el directorio proyecto por que el crm recaptura lo que son los datos del cliente qeu tiene el crm y nosotros ofrecemos lo que es los datos del catalogo»
- L2 (2026-12-03): «vamos a neceitar hacer cambios [...] no podre modificar o subir los cambios en el repositrio»; luego «si» al orden propuesto.
- L3 (2026-12-03), respuestas: precios del administrativo; el administrador asigna grupo; envío automático.
- L4 (2026-12-03): «Sí, aprobada» (spec y propuestas C-01..C-03).
- 2026-12-03: base del CRM restaurada tras la prueba. Conversiones de módulos del catálogo demo quedan con error al reintentar (no existen en el SIS).
- Siguiente: configurar SIS_URL y SIS_TOKEN para uso real; acuerdo del equipo (D-02, D-03); aviso al Grupo 5.
- L5 (2026-12-03): «el problema que aun pillamos es que no se refleja al momento de ver los clientes o suarios dentro del sistema [...]». Causa: servidor del SIS apagado y ningún comprador enviable. Elegido «Todos los clientes»; ampliación de spec «Sí, aprobada».
- 2026-12-03: base local del SIS migrada; 16 clientes visibles en /clientes-crm. Envío automático probado desde consola, no desde el formulario del CRM. Riesgo: item 6 (el CRM no tiene tests); verificación independiente y review pendientes.
- L6 (2026-12-03): «1ª cuota y ver saldo»; ampliación «Sí, aprobada».
- 2026-12-03: sin probar: aprobar una cuota desde las pantallas del CRM (manual o Stripe), botón «Enviar clientes al SIS» y pantallas de saldo en navegador. Riesgo: items 1 (columnas nuevas) y 6 (CRM sin tests); verificación independiente y review pendientes.
- L7 (2026-12-03): «Sí, probar» (venta de prueba, Stripe en modo prueba).
- 2026-12-03: punta a punta desde las pantallas: prospecto, orden de 400 Bs en 3 cuotas, cuotas 1 y 2 pagadas con tarjeta de prueba. SIS creó el estudiante al aprobar la 1ª y actualizó solo: pagado 133.33/saldo 266.67, luego 266.66/133.34. Quedan como DEMO la orden 5 y el prospecto CI 9900001. El envío del enlace por correo falló (SMTP, propio del CRM); se usó «Copiar enlace de pago». Sin probar: botón «Enviar clientes al SIS» y bloque de saldo en el detalle de matrícula. Siguen pendientes verificación independiente y review.
- L8 (2026-12-03): «primero proba esto» (botón de clientes, saldo en la matrícula, review y verificación).
- 2026-12-03: botón «Enviar clientes al SIS» verificado (17 clientes, 1 compra, 0 errores). Bloque «Pagos en el CRM» verificado matriculando al DEMO en la edición completa: total 1500.50, saldo CRM 133.34 solo informativo; el módulo no tiene grupo suelto.
- 2026-12-03: verificación independiente (suite 502 verdes en copia temporal). 2 bloqueantes sin corregir: B1 RF-11, report($e) escribe la dirección del SIS en el log del CRM; B2 RF-12/13/22, ubicacion 160 en el CRM frente a 120 en el SIS rechaza todo el lote. Review nativo aún no iniciado.
