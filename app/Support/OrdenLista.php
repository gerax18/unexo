<?php

namespace App\Support;

/** Orden que pidió el usuario en las listas del panel; por defecto, lo recién creado primero. */
class OrdenLista
{
    /**
     * Solo existen dos criterios, así el pedido nunca llega a la consulta como nombre de columna.
     *
     * @param  array<int, mixed>  $porNombre  columnas o subconsultas del orden alfabético
     */
    public static function aplicar($consulta, array $porNombre, string $creacion = 'created_at')
    {
        $porLetra = request()->query('orden') === 'nombre';
        $pedido = request()->query('dir');
        $sentido = in_array($pedido, ['asc', 'desc'], true) ? $pedido : ($porLetra ? 'asc' : 'desc');

        foreach ($porLetra ? $porNombre : [$creacion] as $columna) {
            $consulta->orderBy($columna, $sentido);
        }

        // Desempate estable: sin él, un registro podría repetirse entre páginas.
        return $consulta->orderBy($consulta->getModel()->getQualifiedKeyName(), $sentido);
    }
}
