<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('clientes_crm', function (Blueprint $table) {
            $table->uuid('id')->primary();
            // Identificador del prospecto en el CRM: con él se une al estudiante si compra.
            $table->string('id_externo_crm', 60)->unique();
            $table->string('nombres', 120);
            $table->string('apellidos', 120)->nullable();
            $table->string('email', 255)->nullable();
            $table->string('telefono', 30)->nullable();
            $table->string('estado', 40)->index();
            $table->string('origen', 120)->nullable();
            $table->string('profesion', 120)->nullable();
            $table->string('ubicacion', 120)->nullable();
            $table->date('fecha_registro')->nullable();
            $table->timestamps();
        });

        // Un menú vacío lo completa el seeder; el que ya existe necesita la opción nueva.
        if (! DB::table('menu_items')->exists() || DB::table('menu_items')->where('ruta', '/clientes-crm')->exists()) {
            return;
        }

        if (! DB::table('permisos')->where('clave', 'matriculas.gestionar')->exists()) {
            return;
        }

        DB::table('menu_items')->insert([
            'id' => (string) Str::uuid(),
            'etiqueta' => 'Clientes del CRM',
            'ruta' => '/clientes-crm',
            'icono' => 'usuarios',
            'permiso_clave' => 'matriculas.gestionar',
            'orden' => 6,
            'activo' => true,
            'created_at' => now(),
            'updated_at' => now(),
        ]);
        Cache::forget('rbac.menu.administrador');
    }

    public function down(): void
    {
        DB::table('menu_items')->where('ruta', '/clientes-crm')->delete();
        Schema::dropIfExists('clientes_crm');
    }
};
