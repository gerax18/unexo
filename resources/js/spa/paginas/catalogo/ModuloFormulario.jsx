import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import cliente, { ErrorDeValidacion } from '../../api/cliente';
import AvisoError from '../../componentes/AvisoError';
import Campo, { claseControl } from '../../componentes/Campo';
import Cargador from '../../componentes/Cargador';
import DialogoConfirmacion from '../../componentes/DialogoConfirmacion';
import EncabezadoPagina from '../../componentes/EncabezadoPagina';
import Icono from '../../componentes/Icono';
import { useToast } from '../../componentes/ToastContext';
import ZonaArchivo from '../../componentes/ZonaArchivo';
import useEnfocarError from '../../hooks/useEnfocarError';
import { cambioDeTemario, MAXIMO_TEMARIO_MB, MENSAJES_TEMARIO } from '../../lib/temario';
import Ayuda from '../../componentes/Ayuda';
import { AYUDAS } from '../../lib/ayudas';

const VACIO = {
    codigo: '',
    nombre: '',
    descripcion: '',
    prerrequisito: '',
    duracion_horas: '',
    precio: '',
    estado_comercial: 'borrador',
    pdf_temario_url: '',
};

export default function ModuloFormulario() {
    const { id } = useParams();
    const navegar = useNavigate();
    const { mostrar } = useToast();
    const editando = Boolean(id);

    const [datos, setDatos] = useState(VACIO);
    const [opciones, setOpciones] = useState({ estados: [], limites: {} });
    const [errores, setErrores] = useState({});
    const [aviso, setAviso] = useState(null);
    useEnfocarError(errores, setAviso);
    const [cargando, setCargando] = useState(true);
    const [enviando, setEnviando] = useState(false);
    const [guardado, setGuardado] = useState({ url: null, enlace: '', esArchivo: false });
    const [archivo, setArchivo] = useState(null);
    const [quitar, setQuitar] = useState(false);
    const [confirmando, setConfirmando] = useState(null);

    useEffect(() => {
        let vigente = true;

        (async () => {
            try {
                const peticiones = [cliente.get('/catalogo/opciones')];
                if (editando) peticiones.push(cliente.get(`/catalogo/modulos/${id}`));

                const [resOpciones, resModulo] = await Promise.all(peticiones);
                if (!vigente) return;

                setOpciones(resOpciones.data);

                if (resModulo) {
                    const m = resModulo.data.data;
                    setDatos({
                        ...VACIO,
                        ...Object.fromEntries(Object.keys(VACIO).map((c) => [c, m[c] ?? ''])),
                    });
                    setGuardado({
                        url: m.temario_url,
                        enlace: m.pdf_temario_url ?? '',
                        esArchivo: m.tiene_temario_archivo,
                    });
                }
            } catch (error) {
                if (vigente) setAviso(error.message);
            } finally {
                if (vigente) setCargando(false);
            }
        })();

        return () => {
            vigente = false;
        };
    }, [editando, id]);

    const cambiar = (campo) => (e) => setDatos((p) => ({ ...p, [campo]: e.target.value }));

    function alEnviar(e) {
        e.preventDefault();
        const cambio = cambioDeTemario({ guardado, archivo, quitar, enlace: datos.pdf_temario_url });
        if (cambio) setConfirmando(cambio);
        else guardar();
    }

    async function guardar() {
        setConfirmando(null);
        setErrores({});
        setAviso(null);
        setEnviando(true);

        try {
            const fd = new FormData();
            Object.entries(datos).forEach(([campo, valor]) => fd.append(campo, valor ?? ''));
            if (archivo) {
                fd.delete('pdf_temario_url');
                fd.append('temario', archivo);
            }
            if (quitar) fd.append('quitar_temario', '1');
            if (editando) fd.append('_method', 'PUT');

            const { data } = await cliente.post(editando ? `/catalogo/modulos/${id}` : '/catalogo/modulos', fd, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            mostrar(data.mensaje);
            navegar('/modulos');
        } catch (error) {
            if (error instanceof ErrorDeValidacion) {
                setErrores(
                    Object.fromEntries(Object.entries(error.errores).map(([c, l]) => [c, l[0]])),
                );
            } else {
                setAviso(error.message);
            }
        } finally {
            setEnviando(false);
        }
    }

    if (cargando) return <Cargador texto="Cargando" />;

    const limites = opciones.limites?.modulos ?? {};

    return (
        <section>
            <EncabezadoPagina
                volverA="/modulos"
                volverTexto="Volver a módulos"
                titulo={editando ? 'Editar módulo' : 'Nuevo módulo'}
            />

            {aviso && (
                <AvisoError className="mb-4">
                    {aviso}
                </AvisoError>
            )}

            <div className="superficie max-w-3xl overflow-hidden rounded-xl shadow-sm">
                <form onSubmit={alEnviar} noValidate className="p-6 sm:p-8">
                    <div className="mb-2 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                        <Campo id="codigo" etiqueta="Código" error={errores.codigo} requerido>
                            {(p) => (
                                <input
                                    {...p}
                                    type="text"
                                    maxLength={limites.codigo}
                                    className={claseControl}
                                    value={datos.codigo}
                                    onChange={cambiar('codigo')}
                                />
                            )}
                        </Campo>

                        <Campo id="duracion_horas" etiqueta="Duración (horas)" error={errores.duracion_horas}>
                            {(p) => (
                                <input
                                    {...p}
                                    type="number"
                                    min="1"
                                    max={limites.duracion_horas}
                                    className={claseControl}
                                    value={datos.duracion_horas}
                                    onChange={cambiar('duracion_horas')}
                                />
                            )}
                        </Campo>

                        <Campo id="precio" etiqueta="Precio como módulo suelto (Bs)" error={errores.precio}>
                            {(p) => (
                                <input
                                    {...p}
                                    type="number"
                                    min="0"
                                    step="0.01"
                                    className={claseControl}
                                    value={datos.precio}
                                    onChange={cambiar('precio')}
                                />
                            )}
                        </Campo>
                    </div>

                    <Campo id="nombre" etiqueta="Nombre" error={errores.nombre} icono="modulos" requerido>
                        {(p) => (
                            <input
                                {...p}
                                type="text"
                                maxLength={limites.nombre}
                                className={claseControl}
                                value={datos.nombre}
                                onChange={cambiar('nombre')}
                            />
                        )}
                    </Campo>

                    <Campo id="descripcion" etiqueta="Descripción" error={errores.descripcion}>
                        {(p) => (
                            <textarea
                                {...p}
                                rows={3}
                                className={claseControl}
                                value={datos.descripcion}
                                onChange={cambiar('descripcion')}
                            />
                        )}
                    </Campo>

                    <Campo
                        id="prerrequisito"
                        etiqueta="Prerrequisito (conocimientos previos)"
                        error={errores.prerrequisito}
                        ayuda="Opcional. Solo informativo: no impide la matrícula."
                        conteo={datos.prerrequisito.length}
                        maximo={limites.prerrequisito ?? 500}
                    >
                        {(p) => (
                            <textarea
                                {...p}
                                rows={2}
                                maxLength={limites.prerrequisito}
                                className={claseControl}
                                value={datos.prerrequisito}
                                onChange={cambiar('prerrequisito')}
                            />
                        )}
                    </Campo>

                    <div className="mt-4 border-t border-(--color-borde) pt-4">
                        <ZonaArchivo
                            etiqueta="Temario en PDF"
                            ayuda={`Un PDF de hasta ${MAXIMO_TEMARIO_MB} MB.`}
                            accept="application/pdf"
                            maxMb={MAXIMO_TEMARIO_MB}
                            esImagen={false}
                            mensajes={MENSAJES_TEMARIO}
                            archivo={archivo}
                            alCambiar={setArchivo}
                            error={errores.temario}
                        />
                        {guardado.esArchivo && !archivo && (
                            <div className="mb-3 flex flex-wrap items-center gap-3 text-sm">
                                {quitar ? (
                                    <span className="text-(--color-texto-suave)">El archivo se quitará al guardar.</span>
                                ) : (
                                    <a
                                        href={guardado.url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1.5 font-medium text-(--color-acento) hover:underline"
                                    >
                                        <Icono nombre="documento" className="h-4 w-4" />
                                        Ver temario actual
                                    </a>
                                )}
                                <button
                                    type="button"
                                    onClick={() => setQuitar((v) => !v)}
                                    className="btn btn-secundario min-h-9! text-xs"
                                >
                                    {quitar ? 'Conservar archivo' : 'Quitar temario'}
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="mb-2 grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                        <Campo
                            id="pdf_temario_url"
                            etiqueta="URL del PDF del Temario"
                            error={errores.pdf_temario_url}
                            icono="enlace"
                            ayuda="Solo si no subes un archivo."
                        >
                            {(p) => (
                                <input
                                    {...p}
                                    type="url"
                                    maxLength={255}
                                    className={claseControl}
                                    disabled={Boolean(archivo)}
                                    value={datos.pdf_temario_url}
                                    onChange={cambiar('pdf_temario_url')}
                                />
                            )}
                        </Campo>

                        <Campo
                            id="estado_comercial"
                            etiqueta="Estado comercial"
                            ayudaEmergente={<Ayuda sobre="el estado comercial" texto={AYUDAS.estadoDeModulo} />}
                            error={errores.estado_comercial}
                            esSelect
                            requerido
                        >
                            {(p) => (
                                <select
                                    {...p}
                                    className={claseControl}
                                    value={datos.estado_comercial}
                                    onChange={cambiar('estado_comercial')}
                                >
                                    {opciones.estados.map((e) => (
                                        <option key={e.valor} value={e.valor}>
                                            {e.etiqueta}
                                        </option>
                                    ))}
                                </select>
                            )}
                        </Campo>
                    </div>

                    <div className="form-acciones">
                        <button
                            type="button"
                            onClick={() => navegar('/modulos')}
                            className="btn btn-secundario"
                        >
                            Cancelar
                        </button>
                        <button type="submit" disabled={enviando} className="btn btn-primario">
                            <Icono nombre="guardar" />
                            {enviando ? 'Guardando…' : 'Guardar'}
                        </button>
                    </div>
                </form>
            </div>

            <DialogoConfirmacion
                abierto={confirmando !== null}
                titulo={confirmando === 'quitar' ? 'Quitar temario' : 'Reemplazar temario'}
                mensaje={
                    confirmando === 'quitar'
                        ? 'El módulo quedará sin temario.'
                        : 'El temario actual se reemplazará por el nuevo.'
                }
                confirmarTexto={confirmando === 'quitar' ? 'Quitar y guardar' : 'Reemplazar y guardar'}
                peligro={confirmando === 'quitar'}
                alConfirmar={guardar}
                alCancelar={() => setConfirmando(null)}
            />
        </section>
    );
}
