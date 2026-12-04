<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;

class EnlaceAcceso extends Mailable
{
    public function __construct(public readonly User $usuario, public readonly string $token) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Crea tu contraseña de NEXO SIS');
    }

    public function content(): Content
    {
        // Tras "#" el token no llega al servidor ni a sus registros.
        $datos = http_build_query(['token' => $this->token, 'correo' => $this->usuario->email]);

        return new Content(view: 'correos.enlace-acceso', with: [
            'enlace' => rtrim(config('app.url'), '/').'/crear-contrasena#'.$datos,
            'horas' => intdiv((int) config('auth.passwords.users.expire'), 60),
        ]);
    }
}
