<?php

namespace Tests\Feature\Api\V1;

use App\Models\SecurityEvent;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdminConsoleTest extends TestCase
{
    use RefreshDatabase;

    public function test_non_admin_receives_stealth_404_and_no_is_admin_flag(): void
    {
        $regular = User::factory()->create(['email' => 'regular@example.com']);
        $token = $regular->createToken('web')->plainTextToken;

        $me = $this->withToken($token)->getJson('/api/v1/auth/me')->assertOk();
        $this->assertArrayNotHasKey('is_admin', $me->json('user'));

        $this->withToken($token)->getJson('/api/v1/admin/overview')->assertNotFound();
        $this->withToken($token)->getJson('/api/v1/admin/users')->assertNotFound();
        $this->withToken($token)->getJson('/api/v1/admin/security-logs')->assertNotFound();
        $this->withToken($token)->getJson('/api/v1/admin/actions')->assertNotFound();
    }

    public function test_admin_overview_users_suspension_unlock_delete_and_audit_trail(): void
    {
        config()->set('app.admin_emails', ['ops@allocat.ph']);

        $admin = User::factory()->create([
            'email' => 'ops@allocat.ph',
            'display_name' => 'Site Admin',
        ]);
        $target = User::factory()->create([
            'email' => 'member@example.com',
            'display_name' => 'Test Member',
            'password' => 'MemberPass123',
        ]);

        $adminToken = $admin->createToken('admin-web')->plainTextToken;
        $targetToken = $target->createToken('member-phone')->plainTextToken;

        // Admin receives is_admin: true on /auth/me
        $this->withToken($adminToken)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.is_admin', true);

        // Overview metrics & DB health
        $this->withToken($adminToken)
            ->getJson('/api/v1/admin/overview')
            ->assertOk()
            ->assertJsonPath('metrics.total_users', 2)
            ->assertJsonPath('health.db_status', 'ok');

        // Users directory exposes metadata only (no password/tokens)
        $usersRes = $this->withToken($adminToken)
            ->getJson('/api/v1/admin/users?search=member')
            ->assertOk()
            ->assertJsonPath('meta.total', 1);
        $firstUser = $usersRes->json('data.0');
        $this->assertArrayNotHasKey('password', $firstUser);
        $this->assertArrayNotHasKey('google_access_token', $firstUser);

        // Cannot suspend self
        $this->withToken($adminToken)
            ->postJson("/api/v1/admin/users/{$admin->id}/suspend")
            ->assertUnprocessable();

        // Suspend target: immediately revokes tokens & blocks login
        $this->withToken($adminToken)
            ->postJson("/api/v1/admin/users/{$target->id}/suspend", ['reason' => 'Spam test'])
            ->assertOk()
            ->assertJsonPath('revoked_sessions', 1);

        $this->app['auth']->forgetGuards();
        $this->withToken($targetToken)->getJson('/api/v1/auth/me')->assertUnauthorized();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'MemberPass123',
        ])->assertForbidden();

        // Reactivate restores login
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->postJson("/api/v1/admin/users/{$target->id}/reactivate")
            ->assertOk();

        // Trigger 5-attempt lockout on target, then unlock via admin
        for ($i = 0; $i < 5; $i++) {
            $this->postJson('/api/v1/auth/login', [
                'email' => 'member@example.com',
                'password' => 'WrongPass999',
            ])->assertUnprocessable();
        }
        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'MemberPass123',
        ])->assertStatus(429);

        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->postJson("/api/v1/admin/users/{$target->id}/unlock-login")
            ->assertOk();

        $this->postJson('/api/v1/auth/login', [
            'email' => 'member@example.com',
            'password' => 'MemberPass123',
        ])->assertOk();

        // Delete target requires exact confirmation email
        $this->app['auth']->forgetGuards();
        $this->withToken($adminToken)
            ->deleteJson("/api/v1/admin/users/{$target->id}", ['confirm_email' => 'wrong@example.com'])
            ->assertUnprocessable();

        $this->withToken($adminToken)
            ->deleteJson("/api/v1/admin/users/{$target->id}", [
                'confirm_email' => 'member@example.com',
                'reason' => 'Cleanup test user',
            ])
            ->assertOk();

        $this->assertDatabaseMissing('users', ['id' => $target->id]);

        // Admin actions audit log recorded every action
        $actions = $this->withToken($adminToken)->getJson('/api/v1/admin/actions')->assertOk();
        $actionTypes = collect($actions->json('data'))->pluck('action_type')->all();
        $this->assertContains('user_suspended', $actionTypes);
        $this->assertContains('user_reactivated', $actionTypes);
        $this->assertContains('lockout_unlocked', $actionTypes);
        $this->assertContains('user_deleted', $actionTypes);
    }

    public function test_admin_system_banner_and_maintenance_pruning(): void
    {
        $admin = User::factory()->create(['email' => 'root@allocat.ph']);
        $admin->forceFill(['is_admin' => true])->save();
        $token = $admin->createToken('ops')->plainTextToken;

        // Publish announcement banner
        $this->withToken($token)
            ->putJson('/api/v1/admin/system/banner', [
                'enabled' => true,
                'message' => 'Scheduled maintenance tonight at 11 PM.',
                'tone' => 'warning',
            ])
            ->assertOk()
            ->assertJsonPath('system_notice.enabled', true);

        // Regular /auth/me includes the active system notice
        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('system_notice.message', 'Scheduled maintenance tonight at 11 PM.')
            ->assertJsonPath('system_notice.tone', 'warning');

        // Seed an old security event and stale token, then prune
        $staleToken = $admin->createToken('old-device');
        $staleToken->accessToken->forceFill(['last_used_at' => now()->subMinutes(30)])->save();

        SecurityEvent::query()->create([
            'user_id' => $admin->id,
            'event_type' => 'login_success',
            'label' => 'Old sign-in',
            'created_at' => now()->subDays(120),
        ]);

        $this->withToken($token)
            ->postJson('/api/v1/admin/system/prune', ['older_than_days' => 90])
            ->assertOk()
            ->assertJsonPath('pruned_tokens', 1)
            ->assertJsonPath('pruned_events', 1);
    }
}
