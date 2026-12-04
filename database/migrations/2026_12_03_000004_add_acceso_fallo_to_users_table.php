<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Marca que el último correo con el enlace de acceso no salió.
        Schema::table('users', fn (Blueprint $tabla) => $tabla->timestamp('acceso_fallo_at')->nullable());
    }

    public function down(): void
    {
        Schema::table('users', fn (Blueprint $tabla) => $tabla->dropColumn('acceso_fallo_at'));
    }
};
