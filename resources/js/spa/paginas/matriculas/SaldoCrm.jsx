/** Estado de la orden de pago en el CRM. Es informativo: el SIS no cobra con estos montos. */
export default function SaldoCrm({ orden }) {
    if (!orden) return <span className="text-sm text-(--color-texto-suave)">Sin datos de pago</span>;

    return (
        <span className="text-sm tabular-nums">
            <strong className={orden.saldo > 0 ? '' : 'text-(--color-exito)'}>Saldo Bs {orden.saldo.toFixed(2)}</strong>
            <span className="block text-xs text-(--color-texto-suave)">
                Orden {orden.numero}: pagado Bs {orden.pagado.toFixed(2)} de Bs {orden.total.toFixed(2)}
            </span>
        </span>
    );
}
