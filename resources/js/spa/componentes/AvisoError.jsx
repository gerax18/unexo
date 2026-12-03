import Icono from './Icono';

/** El aviso general de error, igual en todas las pantallas. */
export default function AvisoError({ children, className = '' }) {
    return (
        <div
            role="alert"
            className={`superficie flex items-start gap-3 border-(--color-error) bg-(--color-error-fondo) p-3 text-sm font-medium text-(--color-error) ${className}`}
        >
            <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0">{children}</div>
        </div>
    );
}
