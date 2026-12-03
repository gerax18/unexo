/** Rangos que se eligen con un clic; pulsar el marcado quita el rango. */
export default function AtajosDeFecha({ etiqueta, opciones, activo, rangoDe, alElegir }) {
    return (
        <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1 rounded-full bg-(--color-superficie-2) p-1">
            {opciones.map(([clave, texto]) => (
                <button
                    key={clave}
                    type="button"
                    aria-pressed={activo === clave}
                    onClick={() => alElegir(activo === clave ? { desde: '', hasta: '' } : rangoDe(clave))}
                    className={`cursor-pointer rounded-full px-3 py-1 text-sm font-medium transition-colors ${
                        activo === clave
                            ? 'bg-(--color-superficie) text-(--color-acento) shadow-sm'
                            : 'text-(--color-texto-suave) hover:text-(--color-texto)'
                    }`}
                >
                    {texto}
                </button>
            ))}
        </div>
    );
}
