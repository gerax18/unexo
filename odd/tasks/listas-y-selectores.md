# Filtros, orden de listas y selectores con buscador (spec 023)
Rama `feat/023-listas` (sobre `feat/021-atajos`) · pruebas: `php artisan test`, `npm run build`, navegador (no hay runner de frontend) · entrega: ask-on-risk, sin push

## Specs
S1 `specs/023-listas-y-selectores/spec.md`, aprobada el 2026-12-03.

## Tasks
- T1 RF-05, RF-12, RF-04 (servidor): 5 por página y orden · inline · hecho (RED: OrdenListasTest 3 fallas; GREEN)
- T2 RF-01..03, RF-13: filtros segmentados y control de orden · inline · hecho (navegador: Grupos, Programas)
- T3 RF-06: ir arriba / ir abajo · inline · hecho
- T4 RF-07, RF-08: certificado fuera del formulario · inline · hecho
- T5 RF-09..11: selectores con buscador · inline · hecho (RED→GREEN no registrado; OpcionesBuscadorTest 3 pasan)
- T6 verificación · hecho: build, 526 pruebas PHP pasan y 6 fallas previas, 16 JS pasan, navegador como Administrador

## Log
- L1 (2026-12-03) "-busca en la web como correguir y mejorar la armoni ade estos filtros de los estados que rompe la armonia -igual buscnaod lo s componentes de la web dntro del ui/ux queiro que las form este ordenadas u mas seguro habra icono o filtros para decicidr orden dentro de los formularios y que por default este en 5 por pagina por que esta por 10 y eso es un poco pele ademas creo que hay un boton para retonrar abajo o arriba en caso de tener basatnte usuario y no estasr haciendo scroll cada rato -sacar en el formualrio de los programas los certificado por que no se toman en cuenta -tambien dentor del formulario la mayoria dentro del eleciones multiples cuando hay muchos datos la list deplegasda creo que se vuelve complicado creo que estaria como in buscado como en el buscador global para aquellos forularioa que peuden tener demasiados datos (busca esa inforamcion dentro de la web)"
- L2 (2026-12-03) "ya esta avisado asi qeu no pasa nada" (certificado) y "ese orden tambien tiene que verse cuando uno crea un nuevo mes decir al crear un nuevo se mostraria en la primera fila en caso que quedamos ordenas por orden alfafetico entornces seria un filtro con un iciono y otro para descendente o dejarlo como esta por orden de cual se creo primero"
- L3 (2026-12-03) "Sí, aprobada"
- Sin revisar en navegador: Docente, Estudiante, modo oscuro, móvil, matrícula nueva, apertura de grupos y plan de programa. Los filtros de Reportes siguen con listas normales.
