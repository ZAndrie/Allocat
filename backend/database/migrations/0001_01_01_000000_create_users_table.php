<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('first_name', 60);
            $table->string('middle_initial', 4)->nullable();
            $table->string('last_name', 60);
            $table->string('display_name', 140);
            $table->string('email', 160)->unique();
            $table->string('contact_number', 32);
            $table->timestamp('email_verified_at')->nullable();
            $table->string('password');
            $table->boolean('is_demo')->default(false);

            // Budget workspace preferences (PostgreSQL-safe string fields & integer centavos)
            $table->string('currency_code', 8)->default('PHP');
            $table->string('tracker_preset', 24)->default('GENERAL');
            $table->integer('savings_target_percent')->default(20);
            $table->json('enabled_modules')->nullable();
            $table->string('allowance_cycle', 20)->default('BIWEEKLY');
            $table->string('next_allowance_date', 10)->nullable();
            $table->string('rollover_mode', 24)->default('SPREAD_REMAINING');
            $table->bigInteger('essential_daily_floor_cents')->default(10000);
            $table->integer('sweep_prompt_hour')->default(21);
            $table->uuid('default_sweep_bucket_id')->nullable();
            $table->boolean('simple_wallet_mode')->default(false);
            $table->bigInteger('cycle_base_daily_cents')->nullable();
            $table->bigInteger('yesterday_rollover_cents')->default(0);
            $table->string('last_rollover_date', 10)->nullable();
            $table->boolean('onboarding_completed')->default(false);

            $table->rememberToken();
            $table->timestamps();
        });

        Schema::create('password_reset_tokens', function (Blueprint $table) {
            $table->string('email')->primary();
            $table->string('token');
            $table->timestamp('created_at')->nullable();
        });

        Schema::create('sessions', function (Blueprint $table) {
            $table->string('id')->primary();
            $table->foreignUuid('user_id')->nullable()->index();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->longText('payload');
            $table->integer('last_activity')->index();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('users');
        Schema::dropIfExists('password_reset_tokens');
        Schema::dropIfExists('sessions');
    }
};
