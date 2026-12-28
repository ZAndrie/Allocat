<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('accounts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 80);
            $table->string('account_type', 24);
            $table->bigInteger('current_balance_cents')->default(0);
            $table->boolean('is_default')->default(false);
            $table->integer('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'updated_at']);
            $table->index(['user_id', 'deleted_at']);
        });

        Schema::create('buckets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('name', 100);
            $table->string('bucket_type', 24);
            $table->bigInteger('current_balance_cents')->default(0);
            $table->bigInteger('target_amount_cents')->nullable();
            $table->string('target_date', 10)->nullable();
            $table->boolean('is_locked')->default(false);
            $table->string('icon', 40)->default('Wallet');
            $table->string('color', 24)->default('#10B981');
            $table->string('share_token', 64)->nullable()->unique();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'bucket_type']);
            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('categories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('domain', 32);
            $table->string('name', 80);
            $table->string('financial_nature', 24);
            $table->string('icon', 40)->default('Tag');
            $table->string('color', 24)->default('#18181B');
            $table->boolean('is_system')->default(false);
            $table->integer('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('debts', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('direction', 20);
            $table->string('counterparty_name', 100);
            $table->bigInteger('principal_cents');
            $table->bigInteger('remaining_cents');
            $table->string('target_due_date', 10)->nullable();
            $table->uuid('linked_bucket_id')->nullable()->index();
            $table->string('note', 255)->nullable();
            $table->string('status', 20)->default('ACTIVE');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('transactions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->uuid('transfer_group_id')->nullable()->index();
            $table->string('transaction_type', 24);
            $table->string('inflow_type', 24)->nullable();
            $table->bigInteger('amount_cents');
            $table->uuid('account_id')->nullable()->index();
            $table->uuid('destination_account_id')->nullable()->index();
            $table->uuid('bucket_id')->nullable()->index();
            $table->uuid('destination_bucket_id')->nullable()->index();
            $table->uuid('category_id')->nullable()->index();
            $table->uuid('debt_id')->nullable()->index();
            $table->boolean('is_shared_pot')->default(false);
            $table->string('note', 255)->nullable();
            $table->string('receipt_local_id', 64)->nullable();
            $table->string('receipt_remote_url', 500)->nullable();
            $table->timestamp('occurred_at');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'occurred_at']);
            $table->index(['user_id', 'is_shared_pot']);
            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('split_rules', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('rule_name', 100);
            $table->string('trigger_type', 24);
            $table->string('split_type', 20);
            $table->bigInteger('allocation_value');
            $table->uuid('destination_bucket_id')->index();
            $table->uuid('linked_debt_id')->nullable()->index();
            $table->integer('priority_order')->default(1);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('quick_log_presets', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('label', 60);
            $table->bigInteger('amount_cents');
            $table->uuid('category_id')->index();
            $table->uuid('default_account_id')->nullable()->index();
            $table->uuid('default_bucket_id')->index();
            $table->string('icon', 40)->default('Coffee');
            $table->integer('sort_order')->default(0);
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('fixed_obligations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('title', 100);
            $table->bigInteger('amount_cents');
            $table->string('due_date', 10);
            $table->string('recurrence', 20)->default('ONCE');
            $table->uuid('category_id')->nullable()->index();
            $table->boolean('is_paid')->default(false);
            $table->uuid('paid_transaction_id')->nullable()->index();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'due_date']);
            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('streaks', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('streak_type', 28);
            $table->integer('current_streak')->default(0);
            $table->integer('highest_streak')->default(0);
            $table->bigInteger('total_swept_cents')->default(0);
            $table->string('last_evaluation_date', 10)->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('daily_snapshots', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('snapshot_date', 10);
            $table->bigInteger('ceiling_cents')->default(0);
            $table->bigInteger('spent_cents')->default(0);
            $table->bigInteger('swept_cents')->default(0);
            $table->bigInteger('rollover_out_cents')->default(0);
            $table->boolean('was_under_budget')->default(true);
            $table->timestamps();
            $table->softDeletes();

            $table->unique(['user_id', 'snapshot_date']);
            $table->index(['user_id', 'updated_at']);
        });

        Schema::create('shared_pot_contributors', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained('users')->cascadeOnDelete();
            $table->uuid('bucket_id')->index();
            $table->string('member_name', 100);
            $table->bigInteger('expected_cents')->default(0);
            $table->bigInteger('paid_cents')->default(0);
            $table->string('status', 16)->default('UNPAID');
            $table->timestamps();
            $table->softDeletes();

            $table->index(['user_id', 'bucket_id']);
            $table->index(['user_id', 'updated_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('shared_pot_contributors');
        Schema::dropIfExists('daily_snapshots');
        Schema::dropIfExists('streaks');
        Schema::dropIfExists('fixed_obligations');
        Schema::dropIfExists('quick_log_presets');
        Schema::dropIfExists('split_rules');
        Schema::dropIfExists('transactions');
        Schema::dropIfExists('debts');
        Schema::dropIfExists('categories');
        Schema::dropIfExists('buckets');
        Schema::dropIfExists('accounts');
    }
};
