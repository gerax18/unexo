<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('compras_crm', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('estudiante_id')->constrained('users')->restrictOnDelete();
            $table->foreignUuid('modulo_id')->constrained('modulos')->restrictOnDelete();
            $table->foreignUuid('programa_id')->nullable()->constrained('programas')->restrictOnDelete();
            // Identificador de la solicitud de compra en el CRM: evita duplicar al reenviar.
            $table->string('referencia', 60);
            $table->decimal('precio_acordado', 10, 2);
            $table->timestamps();
            $table->unique(['estudiante_id', 'referencia', 'modulo_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('compras_crm');
    }
};
