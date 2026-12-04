import { useEffect, useState } from 'react';
import { conBase } from '../base';

// El mismo elemento conserva su color en la tarjeta y en el detalle.
const gradienteDe = (id) => `grad-card-${[...String(id)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 0) % 6}`;

/** Portada de un programa o módulo del catálogo: su imagen o, si no tiene, un color de la paleta. */
export default function PortadaCatalogo({ id, imagen, className = 'h-36' }) {
    const [falloImagen, setFalloImagen] = useState(false);

    useEffect(() => {
        setFalloImagen(false);
    }, [imagen]);

    if (imagen && !falloImagen) {
        return (
            <img
                src={conBase(imagen)}
                alt=""
                onError={() => setFalloImagen(true)}
                className={`w-full object-cover ${className}`}
            />
        );
    }

    return <div aria-hidden="true" className={`w-full ${gradienteDe(id)} ${className}`} />;
}
