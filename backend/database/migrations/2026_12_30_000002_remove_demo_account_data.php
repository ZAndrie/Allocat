<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Remove any previously seeded built-in demo user account and its cascaded records.
     */
    public function up(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        $demoUserIds = DB::table('users')
            ->where('is_demo', true)
            ->orWhere('email', 'demo@allocat.ph')
            ->pluck('id')
            ->all();

        if ($demoUserIds === []) {
            return;
        }

        if (Schema::hasTable('personal_access_tokens')) {
            DB::table('personal_access_tokens')
                ->whereIn('tokenable_id', $demoUserIds)
                ->delete();
        }

        DB::table('users')
            ->whereIn('id', $demoUserIds)
            ->delete();
    }

    public function down(): void
    {
        // One-way cleanup of legacy demo account records.
    }
};
