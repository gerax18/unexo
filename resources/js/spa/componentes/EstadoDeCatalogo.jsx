import Insignia from './Insignia';

const TONOS = { 'En curso': 'exito', Programado: 'aviso' };

/** El estado de un elemento del catálogo y, si aplica, que su matrícula está sin pagar. */
export default function EstadoDeCatalogo({ estado, pendientePago = false }) {
    return (
        <span className="flex flex-wrap items-center gap-1.5">
            {estado && <Insignia tono={TONOS[estado] ?? 'neutro'}>{estado}</Insignia>}
            {pendientePago && <Insignia tono="aviso">Pendiente de pago</Insignia>}
        </span>
    );
}
