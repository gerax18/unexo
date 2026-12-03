import { CRITERIOS, ordenActual } from '../lib/orden';
import { claseControl } from './Campo';
import Icono from './Icono';

/** "Ordenar por" y botón de sentido; la elección viaja en la dirección de la página. */
export default function SelectorOrden({ valorDe, filtrarVarios }) {
    const { criterio, sentido } = ordenActual(valorDe('orden'), valorDe('dir'));
    const ascendente = sentido === 'asc';
    const accion = `Orden ${ascendente ? 'ascendente' : 'descendente'}. Cambiar a ${ascendente ? 'descendente' : 'ascendente'}`;

    return (
        <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-sm text-(--color-texto-suave)">
                <span className="whitespace-nowrap">Ordenar por</span>
                <select
                    className={`${claseControl} min-h-9! w-auto! rounded-full! py-1! text-sm`}
                    value={criterio}
                    onChange={(e) =>
                        filtrarVarios({ orden: e.target.value === 'creacion' ? '' : e.target.value, dir: '' })
                    }
                >
                    {CRITERIOS.map((c) => (
                        <option key={c.valor} value={c.valor}>
                            {c.etiqueta}
                        </option>
                    ))}
                </select>
            </label>
            <button
                type="button"
                className="btn btn-secundario min-h-9! rounded-full! px-2.5!"
                aria-label={accion}
                title={accion}
                onClick={() => filtrarVarios({ dir: ascendente ? 'desc' : 'asc' })}
            >
                <Icono nombre={ascendente ? 'flecha-arriba' : 'flecha-abajo'} className="h-4 w-4" />
            </button>
        </div>
    );
}
