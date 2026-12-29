<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->string('google_id', 64)->nullable()->unique()->after('email');
            $table->string('google_email', 160)->nullable()->after('google_id');
            $table->string('avatar_url', 512)->nullable()->after('google_email');
            $table->string('auth_provider', 20)->default('email')->after('avatar_url');
            $table->boolean('has_password')->default(true)->after('password');

            $table->text('google_access_token')->nullable()->after('onboarding_completed');
            $table->text('google_refresh_token')->nullable()->after('google_access_token');
            $table->timestamp('google_token_expires_at')->nullable()->after('google_refresh_token');
            $table->json('google_scopes')->nullable()->after('google_token_expires_at');
            $table->string('google_drive_file_id', 128)->nullable()->after('google_scopes');
            $table->string('google_sheet_id', 128)->nullable()->after('google_drive_file_id');
            $table->timestamp('google_last_synced_at')->nullable()->after('google_sheet_id');
        });

        Schema::table('fixed_obligations', function (Blueprint $table): void {
            $table->string('google_calendar_event_id', 160)->nullable()->after('paid_transaction_id');
        });
    }

    public function down(): void
    {
        Schema::table('fixed_obligations', function (Blueprint $table): void {
            $table->dropColumn('google_calendar_event_id');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->dropUnique(['google_id']);
            $table->dropColumn([
                'google_id',
                'google_email',
                'avatar_url',
                'auth_provider',
                'has_password',
                'google_access_token',
                'google_refresh_token',
                'google_token_expires_at',
                'google_scopes',
                'google_drive_file_id',
                'google_sheet_id',
                'google_last_synced_at',
            ]);
        });
    }
};
