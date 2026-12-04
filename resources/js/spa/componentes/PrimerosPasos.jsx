import { Link } from 'react-router-dom';
import Icono from './Icono';

/** Lista de pasos para preparar la oferta, en el inicio del Administrador (spec 030). */
export default function PrimerosPasos({ pasos, alOcultar }) {
    const cumplidos = pasos.filter((paso) => paso.cumplido).length;

    return (
        <section aria-labelledby="titulo-pasos" className="superficie mb-8 rounded-xl p-6 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-baseline gap-2">
                    <h2 id="titulo-pasos" className="text-lg font-bold">
                        Primeros pasos
                    </h2>
                    <span className="text-sm text-(--color-texto-suave)">
                        {cumplidos} de {pasos.length} cumplidos
                    </span>
                </div>
                <button type="button" onClick={alOcultar} className="btn btn-secundario min-h-9! text-xs">
                    Ocultar
                </button>
            </div>

            <ol className="list-none divide-y divide-(--color-borde) p-0">
                {pasos.map((paso, indice) => (
                    <li key={paso.clave} className="flex flex-wrap items-center gap-3 py-3">
                        <span
                            aria-hidden="true"
                            className={
                                'grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ' +
                                (paso.cumplido
                                    ? 'bg-(--color-exito-fondo) text-(--color-exito)'
                                    : 'bg-(--color-superficie-2) text-(--color-texto-suave)')
                            }
                        >
                            {paso.cumplido ? <Icono nombre="check" className="h-4 w-4" /> : indice + 1}
                        </span>
                        <div className="min-w-[180px] flex-1">
                            <p className="text-sm font-semibold">
                                {paso.titulo}
                                <span className="sr-only">: {paso.cumplido ? 'cumplido' : 'pendiente'}</span>
                            </p>
                            <p className="text-xs text-(--color-texto-suave)">{paso.detalle}</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {paso.acciones.map((accion) => (
                                <Link key={accion.ruta} to={accion.ruta} className="btn btn-secundario min-h-9! text-xs">
                                    {accion.texto}
                                </Link>
                            ))}
                        </div>
                    </li>
                ))}
            </ol>
        </section>
    );
}
