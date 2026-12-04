import { useEffect, useState } from 'react';
import { avisoDeControl, FALTA_DATO } from '../validacionCampo';
import Icono from './Icono';

export default function Campo({
    id,
    etiqueta,
    error,
    requerido = false,
    children,
    ayuda,
    icono = null,
    esSelect = false,
    esPassword = false,
    conteo = null,
    maximo = null,
    minimo = null,
    valor = '',
    // Icono de ayuda junto al rótulo, fuera de la etiqueta.
    ayudaEmergente = null,
}) {
    const [verClave, setVerClave] = useState(false);
    const [aviso, setAviso] = useState(null);
    const cumpleMinimo = minimo !== null && valor.length >= minimo;
    // El error del servidor manda; un "falta el dato" deja de valer si el campo pasa a opcional.
    const mensaje = error || (aviso === FALTA_DATO && !requerido ? null : aviso);
    const idError = mensaje ? `${id}-error` : undefined;
    const idAyuda = ayuda ? `${id}-ayuda` : undefined;
    const idRegla = minimo !== null ? `${id}-regla` : undefined;
    const descrito = [idAyuda, idRegla, idError].filter(Boolean).join(' ') || undefined;

    // Elegir en un selector con buscador no dispara "change": se avisa por `valor`.
    useEffect(() => {
        if (minimo === null && valor) setAviso(null);
    }, [valor, minimo]);

    function revisar(control) {
        if (!control.matches('input, select, textarea')) return null;
        if (minimo !== null && control.value && control.value.length < minimo) {
            return `Faltan caracteres: usa al menos ${minimo}.`;
        }
        return avisoDeControl(control, requerido);
    }

    function alSalir(e) {
        // Pasar al botón de mostrar contraseña no es abandonar el campo.
        if (e.currentTarget.contains(e.relatedTarget)) return;
        if (e.target.matches('input, select, textarea')) setAviso(revisar(e.target));
    }

    function alCambiar(e) {
        if (aviso) setAviso(revisar(e.target));
    }

    return (
        <div className="campo" onBlur={alSalir} onChange={alCambiar}>
            {ayudaEmergente ? (
                <div className="flex items-start gap-1">
                    <label htmlFor={id} className="campo-etiqueta">
                        <span>{etiqueta}</span>
                        {requerido && (
                            <>
                                <span className="campo-requerido" aria-hidden="true" />
                                <span className="sr-only"> (obligatorio)</span>
                            </>
                        )}
                    </label>
                    <span className="-mt-1">{ayudaEmergente}</span>
                </div>
            ) : (
                <label htmlFor={id} className="campo-etiqueta">
                    <span>{etiqueta}</span>
                    {requerido && (
                        <>
                            <span className="campo-requerido" aria-hidden="true" />
                            <span className="sr-only"> (obligatorio)</span>
                        </>
                    )}
                </label>
            )}

            <div className={`campo-caja ${icono ? 'con-icono' : ''}`}>
                {icono && <Icono nombre={icono} className="campo-icono" />}

                {children({
                    id,
                    type: esPassword ? (verClave ? 'text' : 'password') : undefined,
                    'aria-describedby': descrito,
                    'aria-invalid': mensaje ? true : undefined,
                })}

                {esSelect && <Icono nombre="chevron" className="campo-flecha" />}

                {esPassword && (
                    <button
                        type="button"
                        onClick={() => setVerClave((v) => !v)}
                        aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="campo-ojo"
                    >
                        <Icono nombre={verClave ? 'ojo-tachado' : 'ojo'} className="h-4 w-4" />
                    </button>
                )}
            </div>

            {conteo !== null && maximo && (
                <p className="mt-1 text-right text-xs tabular-nums text-(--color-texto-suave)">
                    {conteo} / {maximo}
                </p>
            )}

            {ayuda && (
                <p id={idAyuda} className="mt-1 text-xs text-(--color-texto-suave)">
                    {ayuda}
                </p>
            )}

            {minimo !== null && (
                <p
                    id={idRegla}
                    className={`mt-1 flex items-center gap-1 text-xs ${cumpleMinimo ? 'text-(--color-exito)' : 'text-(--color-texto-suave)'}`}
                >
                    <Icono nombre={cumpleMinimo ? 'check' : 'info'} className="h-4 w-4 shrink-0" />
                    <span>
                        Mínimo {minimo} caracteres{cumpleMinimo ? ': cumplido' : ''}
                    </span>
                </p>
            )}

            <div aria-live="polite">
                {mensaje && (
                    <p id={idError} className="campo-error">
                        <Icono nombre="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{mensaje}</span>
                    </p>
                )}
            </div>
        </div>
    );
}

export const claseControl = 'campo-control';
