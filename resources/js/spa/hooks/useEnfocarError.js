import { useEffect } from 'react';

/**
 * Al rechazarse un formulario, lleva al primer campo con error. Si ningún campo
 * lo muestra, publica el mensaje en el aviso general para que no se pierda.
 */
export default function useEnfocarError(errores, setAviso) {
    useEffect(() => {
        const mensaje = Object.values(errores).find(Boolean);
        if (!mensaje) return;

        const destino = document.querySelector('[aria-invalid="true"]') ?? document.querySelector('.campo-error');
        if (!destino) {
            setAviso(mensaje);
            return;
        }

        destino.focus({ preventScroll: true });
        destino.scrollIntoView({ block: 'center' });
    }, [errores, setAviso]);
}
