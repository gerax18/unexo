import { useState } from 'react';
import cliente, { ErrorDeValidacion, prepararCsrf } from '../api/cliente';
import Campo, { claseControl } from './Campo';
import Icono from './Icono';

/** Pide por correo un enlace para crear o recuperar la contraseña. */
export default function PedirEnlace() {
    const [correo, setCorreo] = useState('');
    const [error, setError] = useState(null);
    const [mensaje, setMensaje] = useState(null);
    const [enviando, setEnviando] = useState(false);

    async function enviar(evento) {
        evento.preventDefault();
        setError(null);
        setMensaje(null);
        setEnviando(true);

        try {
            await prepararCsrf();
            const { data } = await cliente.post('/acceso/olvide', { correo });
            setMensaje(data.mensaje);
        } catch (e) {
            setError(e instanceof ErrorDeValidacion ? e.errores.correo?.[0] : e.message);
        } finally {
            setEnviando(false);
        }
    }

    return (
        <form onSubmit={enviar} noValidate className="space-y-2">
            <Campo id="correo-enlace" etiqueta="Tu correo" error={error} icono="correo" requerido>
                {(props) => (
                    <input
                        {...props}
                        type="email"
                        autoComplete="email"
                        className={claseControl}
                        value={correo}
                        onChange={(e) => setCorreo(e.target.value)}
                    />
                )}
            </Campo>
            <button type="submit" disabled={enviando} className="btn btn-secundario w-full">
                <Icono nombre="correo" />
                {enviando ? 'Enviando…' : 'Enviarme un enlace'}
            </button>
            {mensaje && (
                <p role="status" className="text-sm font-medium text-(--color-exito)">
                    {mensaje}
                </p>
            )}
        </form>
    );
}
