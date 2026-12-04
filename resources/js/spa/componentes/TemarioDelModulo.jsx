import { useState } from 'react';
import cliente, { ErrorDeValidacion } from '../api/cliente';
import { MAXIMO_TEMARIO_MB, MENSAJES_TEMARIO } from '../lib/temario';
import AvisoError from './AvisoError';
import DialogoConfirmacion from './DialogoConfirmacion';
import Icono from './Icono';
import { useToast } from './ToastContext';
import ZonaArchivo from './ZonaArchivo';

/** Temario de un módulo en el detalle del catálogo: todos lo abren; quien lo dicta además lo cambia (spec 028). */
export default function TemarioDelModulo({ modulo, alCambiar }) {
    const { mostrar } = useToast();
    const [eligiendo, setEligiendo] = useState(false);
    const [archivo, setArchivo] = useState(null);
    const [confirmando, setConfirmando] = useState(null); // 'reemplazar' | 'quitar'
    const [enviando, setEnviando] = useState(false);
    const [error, setError] = useState(null);

    const cerrar = () => {
        setEligiendo(false);
        setArchivo(null);
        setError(null);
    };

    async function enviar(peticion) {
        setConfirmando(null);
        setEnviando(true);
        setError(null);

        try {
            const { data } = await peticion();
            mostrar(data.mensaje);
            cerrar();
            await alCambiar();
        } catch (e) {
            setError(e instanceof ErrorDeValidacion ? e.errores.temario?.[0] ?? e.message : e.message);
        } finally {
            setEnviando(false);
        }
    }

    const ruta = `/modulos/${modulo.id}/temario`;

    const subir = () =>
        enviar(() => {
            const fd = new FormData();
            fd.append('temario', archivo);

            return cliente.post(ruta, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        });

    const quitar = () => enviar(() => cliente.delete(ruta));

    return (
        <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
                {modulo.temario_url && (
                    <a
                        href={modulo.temario_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-sm font-medium text-(--color-acento) hover:underline"
                    >
                        <Icono nombre="documento" className="h-4 w-4" />
                        Temario PDF
                    </a>
                )}
                {modulo.puede_editar_temario && !eligiendo && (
                    <>
                        <button type="button" onClick={() => setEligiendo(true)} className="btn btn-secundario min-h-9! text-xs">
                            <Icono nombre="subir-archivo" className="h-4 w-4" />
                            {modulo.tiene_temario ? 'Reemplazar temario' : 'Subir temario'}
                        </button>
                        {modulo.tiene_temario && (
                            <button
                                type="button"
                                disabled={enviando}
                                onClick={() => setConfirmando('quitar')}
                                className="btn btn-secundario min-h-9! text-xs"
                            >
                                Quitar temario
                            </button>
                        )}
                    </>
                )}
            </div>

            {eligiendo && (
                <div>
                    <ZonaArchivo
                        etiqueta="Temario del módulo"
                        ayuda={`Un PDF de hasta ${MAXIMO_TEMARIO_MB} MB.`}
                        accept="application/pdf"
                        maxMb={MAXIMO_TEMARIO_MB}
                        esImagen={false}
                        mensajes={MENSAJES_TEMARIO}
                        archivo={archivo}
                        alCambiar={setArchivo}
                    />
                    <div className="mt-2 flex flex-wrap gap-2">
                        <button
                            type="button"
                            disabled={!archivo || enviando}
                            onClick={() => (modulo.tiene_temario ? setConfirmando('reemplazar') : subir())}
                            className="btn btn-primario min-h-9! text-xs"
                        >
                            <Icono nombre="guardar" className="h-4 w-4" />
                            {enviando ? 'Guardando…' : 'Guardar temario'}
                        </button>
                        <button type="button" onClick={cerrar} className="btn btn-secundario min-h-9! text-xs">
                            Cancelar
                        </button>
                    </div>
                </div>
            )}

            {error && <AvisoError>{error}</AvisoError>}

            <DialogoConfirmacion
                abierto={confirmando !== null}
                titulo={confirmando === 'quitar' ? 'Quitar temario' : 'Reemplazar temario'}
                mensaje={
                    confirmando === 'quitar'
                        ? `El módulo "${modulo.nombre}" quedará sin temario.`
                        : `El temario actual de "${modulo.nombre}" se reemplazará por el archivo elegido.`
                }
                confirmarTexto={confirmando === 'quitar' ? 'Quitar' : 'Reemplazar'}
                peligro={confirmando === 'quitar'}
                alConfirmar={confirmando === 'quitar' ? quitar : subir}
                alCancelar={() => setConfirmando(null)}
            />
        </div>
    );
}
