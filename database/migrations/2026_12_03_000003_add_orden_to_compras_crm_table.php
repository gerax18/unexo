<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Estado de la orden de pago en el CRM, solo informativo: el SIS no cobra con esto.
        Schema::table('compras_crm', function (Blueprint $table) {
            $table->string('orden_numero', 60)->nullable();
            $table->decimal('orden_total', 10, 2)->nullable();
            $table->decimal('orden_pagado', 10, 2)->nullable();
            $table->decimal('orden_saldo', 10, 2)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('compras_crm', function (Blueprint $table) {
            $table->dropColumn(['orden_numero', 'orden_total', 'orden_pagado', 'orden_saldo']);
        });
    }
};
