<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('system_errors', function (Blueprint $table): void {
            $table->id();
            $table->string('fingerprint', 64)->unique();
            $table->string('source', 24)->default('backend'); // backend | frontend
            $table->string('level', 16)->default('error');    // error | critical | warning
            $table->string('exception_class', 160);
            $table->text('message');
            $table->string('location', 255)->nullable();
            $table->string('route', 255)->nullable();
            $table->string('method', 12)->nullable();
            $table->unsignedInteger('occurrences')->default(1);
            $table->timestamp('first_seen_at')->useCurrent();
            $table->timestamp('last_seen_at')->useCurrent()->index();
            $table->timestamp('resolved_at')->nullable()->index();
            $table->json('context')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_errors');
    }
};
