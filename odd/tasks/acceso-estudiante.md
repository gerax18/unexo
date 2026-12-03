# Acceso del estudiante por correo (020)

Rama: `feat/020-acceso-estudiante` (sale de 019, sin push). Entrega: ask-on-risk. Tests: `php artisan test`. Espejo Engram: pendiente (mem_save bloqueado por un hook).

## Specs

`specs/020-acceso-estudiante/spec.md` (RF-01..RF-09, RNF-01..04, CA-01..CA-08). Es la fuente.

## Tasks

- [x] T1 Enlace, definir contraseña y olvido (RF-03..RF-05, RF-07) — inline
- [x] T2 Envío automático, reenvío y fallo visible (RF-01, RF-02, RF-06, RF-08, RF-09) — inline
- [x] T3 Pantallas — inline
- [x] T4 Punta a punta local — inline

## Log

- L1 (2026-12-03), pedido: «a mi me gusta por correo personal y que sea automatico de esa manera no estamos creando contrasena o aplicacndo botones cada vez que un estudiante tenga acceso al sis cada vez que crea una cuenta y pida contrasena»
- L2 (2026-12-03): «Sí, aprobada». C-05 (cuenta que envía) sigue abierta.
- 2026-12-03: T1/T2 commit 1da7226 (RED 10 fallas -> GREEN 10), T3 9c54221 (build ok). Suite 506 verdes + 6 fallas previas. Migración 000004 aplicada en local. Punta a punta: «Enviar enlace de acceso» a DEMO, enlace abierto, contraseña creada y enlace consumido. Sin probar en navegador: «¿Olvidaste tu contraseña?», alta manual de estudiante, correo real. APP_URL local es http://localhost: debe apuntar al puerto del SIS. Riesgo: item 2 (credenciales) y 1 (columna nueva); verificación independiente en curso, review pendiente.
- 2026-12-03: verificación independiente: 3 bloqueantes (aviso de reenvío borrado, envío diferido retenía la respuesta, enlace en registros con correo "log" en producción). Corregidos: 12 pruebas, suite 508 verdes + 6 previas, build ok; con correo colgado la respuesta se completa en 0.34 s (php -S). Recheck pendiente.
- 2026-12-03: recheck: los 3 bloqueantes cerrados (B1 por lectura; B2 con php -S, Apache sin medir). Aviso: MAIL_MAILER=failover sí dejaría el enlace en registros.
