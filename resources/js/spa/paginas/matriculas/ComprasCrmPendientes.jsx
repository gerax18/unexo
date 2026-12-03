import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import cliente from '../../api/cliente';
import TablaDatos from '../../componentes/TablaDatos';
import { formatoFecha } from '../../lib/fechas';
import SaldoCrm from './SaldoCrm';

const COLUMNAS = [
    { etiqueta: 'Estudiante' },
    { etiqueta: 'Módulo comprado' },
    { etiqueta: 'Precio acordado' },
    { etiqueta: 'Pagos en el CRM' },
    { etiqueta: 'Fecha' },
    { etiqueta: 'Acciones', srOnly: true, alinear: 'derecha' },
];

export default function ComprasCrmPendientes() {
    const [pagina, setPagina] = useState(1);
    const [datos, setDatos] = useState(null);
    const [aviso, setAviso] = useState(null);
    const { hash } = useLocation();

    useEffect(() => {
        if (datos && hash === '#compras') document.getElementById('compras')?.scrollIntoView({ block: 'start' });
    }, [datos, hash]);

    useEffect(() => {
        cliente
            .get(`/compras-crm?page=${pagina}`)
            .then(({ data }) => setDatos(data))
            .catch((error) => setAviso(error.message));
    }, [pagina]);

    if (aviso) {
        return (
            <p role="alert" className="superficie mb-4 border-(--color-error) p-3 text-sm text-(--color-error)">
                {aviso}
            </p>
        );
    }

    if (!datos?.data?.length) {
        // Quien llega por el atajo debe saber que no hay nada pendiente.
        if (!datos || hash !== '#compras') return null;
        return (
            <p id="compras" role="status" className="superficie mb-6 rounded-xl p-4 text-sm text-(--color-texto-suave)">
                No hay compras del CRM por matricular.
            </p>
        );
    }

    const { current_page: actual, last_page: ultima, total } = datos.meta;

    return (
        <div id="compras" className="mb-6">
            <h2 className="mb-2 text-base font-bold">Compras del CRM por matricular ({total})</h2>
            <TablaDatos caption="Compras del CRM pendientes de matricular" columnas={COLUMNAS} compacto>
                {datos.data.map((c) => (
                    <tr key={c.id}>
                        <td className="px-4 py-3.5">
                            <p className="text-sm font-semibold">{c.estudiante.nombre}</p>
                            <p className="text-xs text-(--color-texto-suave)">{c.estudiante.email}</p>
                        </td>
                        <td className="px-4 py-3.5">
                            <p className="text-sm font-medium">{c.modulo.nombre}</p>
                            <p className="text-xs text-(--color-texto-suave)">{c.programa ?? 'Módulo suelto'}</p>
                        </td>
                        <td className="px-4 py-3.5 text-sm tabular-nums">Bs {c.precio_acordado.toFixed(2)}</td>
                        <td className="px-4 py-3.5">
                            <SaldoCrm orden={c.orden} />
                        </td>
                        <td className="px-4 py-3.5 text-sm tabular-nums">{formatoFecha(c.fecha)}</td>
                        <td className="px-4 py-3.5 text-right">
                            <Link to="/matriculas/nueva" className="text-sm font-semibold underline">
                                Matricular
                            </Link>
                        </td>
                    </tr>
                ))}
            </TablaDatos>
            {ultima > 1 && (
                <div className="mt-2 flex items-center justify-end gap-3 text-sm">
                    <button type="button" className="underline" disabled={actual === 1} onClick={() => setPagina(actual - 1)}>
                        Anterior
                    </button>
                    <span>
                        {actual} de {ultima}
                    </span>
                    <button type="button" className="underline" disabled={actual === ultima} onClick={() => setPagina(actual + 1)}>
                        Siguiente
                    </button>
                </div>
            )}
        </div>
    );
}
