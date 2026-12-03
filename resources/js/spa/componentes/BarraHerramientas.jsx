import GrupoDeFiltro from './GrupoDeFiltro';
import Icono from './Icono';
import SelectorOrden from './SelectorOrden';

export default function BarraHerramientas({
    pildoras = [],
    pildoraActiva = '',
    alSeleccionarPildora,
    etiquetaPildoras = 'Estado',
    grupos = [],
    orden = null,
    busqueda = '',
    alCambiarBusqueda,
    alBuscar,
    alLimpiarBusqueda,
    placeholder = 'Buscar…',
    mostrarBotonBuscar = true,
}) {
    return (
        <div className="superficie mb-6 flex flex-col gap-3 rounded-xl p-4 shadow-sm">
            {pildoras.length > 0 && (
                <GrupoDeFiltro
                    etiqueta={etiquetaPildoras}
                    opciones={pildoras.map((p) => ({
                        etiqueta: p.etiqueta,
                        activo: typeof p.activo === 'boolean' ? p.activo : pildoraActiva === p.valor,
                        elegir: () => (p.onClick ? p.onClick() : alSeleccionarPildora?.(p.valor)),
                    }))}
                />
            )}
            {grupos.map((g) => (
                <GrupoDeFiltro
                    key={g.etiqueta}
                    etiqueta={g.etiqueta}
                    opciones={g.opciones.map(([valor, etiqueta]) => ({
                        etiqueta,
                        activo: g.valor === valor,
                        elegir: () => g.alElegir(valor),
                    }))}
                />
            ))}

            <div className="flex flex-wrap items-center gap-3">
            {alCambiarBusqueda && (
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        alBuscar?.(busqueda);
                    }}
                    className="flex min-w-[260px] flex-1 items-center gap-2"
                >
                    <div className="relative flex-1">
                        <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-(--color-texto-suave)">
                            <Icono nombre="buscar" className="h-4 w-4" />
                        </span>
                        <input
                            type="search"
                            value={busqueda}
                            onChange={(e) => alCambiarBusqueda(e.target.value)}
                            placeholder={placeholder}
                            aria-label={placeholder}
                            className="w-full rounded-lg border border-(--color-borde) bg-(--color-superficie-cabecera) py-2 pr-3 pl-9 text-sm text-(--color-texto) transition-all focus:border-(--color-acento) focus:bg-(--color-superficie) focus:ring-2 focus:ring-(--color-realce)/30 focus:outline-none"
                        />
                    </div>
                    {busqueda && alLimpiarBusqueda && (
                        <button
                            type="button"
                            onClick={alLimpiarBusqueda}
                            className="rounded-lg bg-(--color-superficie-2) px-2.5 py-2 text-xs font-medium text-(--color-texto-suave) transition-colors hover:text-(--color-texto)"
                        >
                            Limpiar
                        </button>
                    )}
                    {mostrarBotonBuscar && (
                        <button type="submit" className="btn btn-primario min-h-9! px-4! text-sm">
                            Buscar
                        </button>
                    )}
                </form>
            )}
            {orden && <SelectorOrden {...orden} />}
            </div>
        </div>
    );
}
