/** Textos de las ayudas ⓘ del Administrador (spec 030 RF-07). */
export const AYUDAS = {
    programas: 'Un programa agrupa módulos en un orden. Para dictarlo se abre una edición.',
    modulos: 'Un módulo puede formar parte de varios programas o dictarse suelto.',
    ediciones: 'Una edición es cada vez que se dicta un programa, con sus fechas. Sus grupos se arman módulo por módulo.',
    grupos: 'Un grupo es la clase de un módulo: tiene docente, período, modalidad y horarios.',
    estadoDePrograma:
        'Borrador: todavía se está preparando. Abierto: se ofrece al CRM si tiene al menos un módulo abierto. Cerrado: ya no se ofrece.',
    estadoDeModulo: 'Borrador: todavía se está preparando. Abierto: se ofrece al CRM. Cerrado: ya no se ofrece.',
    visibleParaCrm: 'El CRM ve los programas abiertos que tienen al menos un módulo abierto.',
    estadoDeEdicion: 'Al cambiar el estado de la edición, sus grupos pasan al mismo estado.',
    planDeEstudio: 'El orden de esta lista es el plan de estudio. Quitar un módulo no lo elimina del sistema.',
};
