# Reportes ampliados (spec 018)
Rama `feat/018-reportes-ampliados` (sobre `feat/020-acceso-estudiante`) · entrega: ask-on-risk · pruebas: `php artisan test`

## Specs
Fuente: `specs/018-reportes-ampliados/` (spec aprobada, plan, contracts, data-model). RF-50..RF-65.
- S1: reporte de usuarios (RF-54..57). S2: ediciones (RF-58..61). S3: matrículas nominal (RF-62..65).
- S4: pantalla, PDF, Excel, solo Administrador (RF-50..53).
- Supuesto del plan (P-1/P-2): se heredan los textos vigentes de acceso denegado y error de descarga de 008.

## Tasks
- T1 S1-S3 servicios, filtros, rutas y pruebas · inline · hecho · fd6954c (RED 14 fallos, GREEN 92)
- T2 S4 pantalla (`Reportes.jsx`) · inline · hecho · a6f46c7
- T3 verificación · propia (evaluación nativa: medium, review_due=false under_budget) · hecho

## Log
- L1 (2026-12-03) Pedido: "de mometnos dejemos los cambios grandes y concentremonos con el orden de recomendacion". Primer punto recomendado: reportes (spec 018). Aulas queda fuera de la 018.
- L2 (2026-12-03) Suite 517 pasan, 6 fallos previos. Build ok. En el navegador: ediciones y nominal con datos reales, usuarios carga; las 6 descargas responden 200. No se abrió a ojo el contenido de los PDF. Espejo Engram pendiente.
