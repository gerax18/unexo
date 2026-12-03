<p>Hola, {{ $usuario->nombre_completo }}:</p>

<p>Ya tienes una cuenta en NEXO SIS. Inicias sesión con este correo: <strong>{{ $usuario->email }}</strong></p>

<p><a href="{!! $enlace !!}">Crear mi contraseña</a></p>

<p>El enlace sirve una sola vez y vence en {{ $horas }} horas. Si venció, pide otro desde "¿Olvidaste tu contraseña?" en el inicio de sesión.</p>

<p>Si no esperabas este mensaje, ignóralo.</p>
