import { useState } from 'react';
import cliente, { ErrorDeValidacion, prepararCsrf } from '../api/cliente';
import { conBase } from '../base';
import Campo, { claseControl } from '../componentes/Campo';
import Icono from '../componentes/Icono';
import PedirEnlace from '../componentes/PedirEnlace';

/** Destino del enlace de acceso: los datos viajan tras "#", que no llega al servidor. */
export default function CrearContrasena() {
    const [enlace] = useState(() => new URLSearchParams(window.location.hash.slice(1)));
    const [datos, setDatos] = useState({ password: '', password_confirmation: '' });
    const [errores, setErrores] = useState({});
    const [aviso, setAviso] = useState(null);
    const [listo, setListo] = useState(null);
    const [enviando, setEnviando] = useState(false);

    const cambiar = (campo) => (e) => setDatos((previo) => ({ ...previo, [campo]: e.target.value }));
    const vencido = errores.token || !enlace.get('token') || !enlace.get('correo');

    async function enviar(evento) {
        evento.preventDefault();
        setErrores({});
        setAviso(null);
        setEnviando(true);

        try {
            await prepararCsrf();
            const { data } = await cliente.post('/acceso/contrasena', {
                ...datos,
                correo: enlace.get('correo'),
                token: enlace.get('token'),
            });
            setListo(data.mensaje);
        } catch (e) {
            if (e instanceof ErrorDeValidacion) {
                setErrores(Object.fromEntries(Object.entries(e.errores).map(([campo, lista]) => [campo, lista[0]])));
            } else {
                setAviso(e.message);
            }
        } finally {
            setEnviando(false);
        }
    }

    const campo = (id, etiqueta, minimo = null) => (
        <Campo
            id={id}
            etiqueta={etiqueta}
            minimo={minimo}
            valor={datos[id]}
            error={errores[id]}
            icono="candado"
            esPassword
            requerido
        >
            {(props) => (
                <input {...props} autoComplete="new-password" className={claseControl} value={datos[id]} onChange={cambiar(id)} />
            )}
        </Campo>
    );

    return (
        <main className="flex min-h-screen items-center justify-center px-4 py-12">
            <div className="superficie w-full max-w-sm rounded-xl p-6 shadow-sm">
                <h1 className="mb-1 text-2xl font-extrabold tracking-tight">Crea tu contraseña</h1>

                {listo ? (
                    <p role="status" className="my-4 text-sm font-medium text-(--color-exito)">
                        {listo}
                    </p>
                ) : vencido ? (
                    <>
                        <p role="alert" className="my-4 text-sm font-medium text-(--color-error)">
                            {errores.token ?? 'El enlace está incompleto. Pide uno nuevo.'}
                        </p>
                        <PedirEnlace />
                    </>
                ) : (
                    <>
                        <p className="mb-4 text-sm text-(--color-texto-suave)">Para {enlace.get('correo')}</p>
                        {aviso && (
                            <p role="alert" className="mb-4 text-sm font-medium text-(--color-error)">
                                {aviso}
                            </p>
                        )}
                        <form onSubmit={enviar} noValidate className="space-y-2">
                            {campo('password', 'Contraseña nueva', 8)}
                            {campo('password_confirmation', 'Repite la contraseña')}
                            <button type="submit" disabled={enviando} className="btn btn-primario w-full">
                                <Icono nombre="guardar" />
                                {enviando ? 'Guardando…' : 'Guardar contraseña'}
                            </button>
                        </form>
                    </>
                )}

                <a href={conBase('/')} className="mt-6 block text-center text-sm font-semibold text-(--color-acento)">
                    Ir al inicio de sesión
                </a>
            </div>
        </main>
    );
}
