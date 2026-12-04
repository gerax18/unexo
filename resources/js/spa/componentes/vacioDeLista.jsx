import { Link } from 'react-router-dom';
import Icono from './Icono';

/**
 * Textos y botón de una lista sin filas (spec 022): distingue "los filtros no encontraron nada"
 * de "todavía no hay registros". Sin `crear`, el rol no puede registrarlos y solo se explica.
 */
export default function vacioDeLista({ filtrado = false, quitar, titulo, descripcion, crear = null }) {
    if (filtrado) {
        return {
            vacioTitulo: 'No encontramos resultados',
            vacioDescripcion: 'Ningún registro coincide con la búsqueda o los filtros.',
            vacioAccion: (
                <button type="button" onClick={quitar} className="btn btn-secundario">
                    Quitar filtros
                </button>
            ),
        };
    }

    return {
        vacioTitulo: titulo,
        vacioDescripcion: descripcion,
        vacioAccion: crear && (
            <Link to={crear.ruta} className="btn btn-primario">
                <Icono nombre="mas" className="h-4 w-4" />
                {crear.texto}
            </Link>
        ),
    };
}
