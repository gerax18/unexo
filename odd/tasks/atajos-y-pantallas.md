# Atajos (spec 021) y pantallas sin datos / formularios (spec 022)
Rama `feat/021-atajos` (sobre `feat/018-reportes-ampliados`) · pruebas: `php artisan test`, `npm run build`, navegador (no hay runner de frontend)

## Specs
`specs/021-atajos-navegacion/spec.md` (S1) y `specs/022-pantallas-vacias-formularios/spec.md` (S2), aprobadas el 2026-12-03.

## Tasks
- T1 021 RF-01..07 acciones rápidas y enlaces · inline · hecho · ec787c6
- T2 021 RF-08..11 teclas e icono · inline · hecho · 19e59f7 (probado en navegador como Administrador)
- T3 022 RF-01..03 pantallas sin datos · inline · hecho · 90a061e
- T4 022 RF-04..07 formularios · inline · hecho · 4c9904b
- T5 verificación · hecho: build, 518 pruebas pasan y 6 fallas previas, navegador como Administrador

## Log
- L1 (2026-12-03) "Sí, aprobadas". Antes: "recuerda no peder el tema o las caracteristicas que ya tiene el sis utilizar la paleta de colores que ya tiene el sis como su topograifa y tamano de letras".
- Sin runner de frontend: la regla de avisos se probó con un script temporal. Docente, Estudiante y modo oscuro sin revisar en navegador.
- L2 (2026-12-03) "creo que no es necesario si esta esta avisando cuales son los campos que falta no es asi ?" y "Sí, en todos": en usuarios, perfil, módulo, programa, aula y pagos se quita «Revisa los campos marcados.» y se enfoca el primer campo con error; el aviso general queda para fallos sin campo. Build y navegador (usuario nuevo) comprobados; los otros cinco formularios no.
