const claseFecha = 'cursor-pointer bg-transparent py-1 text-sm text-(--color-texto) focus:outline-none';

/** Las dos fechas son un solo control: un rango. */
export default function RangoDeFechas({ etiqueta = null, desde, hasta, alCambiar }) {
    return (
        <div
            role="group"
            aria-label={etiqueta ?? 'Rango de fechas'}
            className="flex flex-wrap items-center gap-x-4 rounded-3xl border border-(--color-borde) px-4 py-0.5 text-sm text-(--color-texto-suave) focus-within:border-(--color-acento) focus-within:ring-2 focus-within:ring-(--color-realce)/30"
        >
            {etiqueta && <span className="font-medium">{etiqueta}</span>}
            <label className="flex items-center gap-2">
                Desde
                <input
                    type="date"
                    className={claseFecha}
                    value={desde}
                    max={hasta || undefined}
                    onChange={(e) => alCambiar('desde', e.target.value)}
                />
            </label>
            <label className="flex items-center gap-2">
                Hasta
                <input
                    type="date"
                    className={claseFecha}
                    value={hasta}
                    min={desde || undefined}
                    onChange={(e) => alCambiar('hasta', e.target.value)}
                />
            </label>
        </div>
    );
}
