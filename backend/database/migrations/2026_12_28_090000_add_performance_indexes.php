<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('transactions', function (Blueprint $table): void {
            $table->index(['user_id', 'occurred_at'], 'idx_transactions_user_occurred');
            $table->index(['user_id', 'bucket_id', 'is_shared_pot'], 'idx_transactions_user_bucket_shared');
        });

        Schema::table('shared_pot_contributors', function (Blueprint $table): void {
            $table->index(['bucket_id', 'user_id'], 'idx_contributors_bucket_user');
        });
    }

    public function down(): void
    {
        Schema::table('transactions', function (Blueprint $table): void {
            $table->dropIndex('idx_transactions_user_occurred');
            $table->dropIndex('idx_transactions_user_bucket_shared');
        });

        Schema::table('shared_pot_contributors', function (Blueprint $table): void {
            $table->dropIndex('idx_contributors_bucket_user');
        });
    }
};
