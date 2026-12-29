<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Str;
use Tests\TestCase;

class AuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_health_endpoint_returns_ok(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response
            ->assertOk()
            ->assertJson([
                'status' => 'ok',
                'app' => 'Allocat API',
            ]);

        $this->getJson('/api/v1/health?warm=1')
            ->assertOk()
            ->assertJson([
                'status' => 'ok',
                'app' => 'Allocat API',
                'db' => 'ok',
            ]);
    }

    public function test_user_can_register_with_structured_name_email_and_contact_number(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'last_name' => 'Santos',
            'first_name' => 'Maria',
            'middle_initial' => 'c.',
            'email' => '  Maria.Santos@Example.COM  ',
            'contact_number' => '0917 555 0199',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ]);

        $response
            ->assertCreated()
            ->assertJsonStructure(['token', 'user' => ['id', 'email', 'first_name', 'middle_initial', 'last_name', 'display_name', 'contact_number']])
            ->assertJsonPath('user.email', 'maria.santos@example.com')
            ->assertJsonPath('user.first_name', 'Maria')
            ->assertJsonPath('user.middle_initial', 'C')
            ->assertJsonPath('user.last_name', 'Santos')
            ->assertJsonPath('user.display_name', 'Maria C. Santos')
            ->assertJsonPath('user.contact_number', '0917 555 0199')
            ->assertJsonPath('user.is_demo', false);

        $userId = (string) $response->json('user.id');
        $this->assertTrue(Str::isUuid($userId));

        $this->assertDatabaseHas('users', [
            'id' => $userId,
            'email' => 'maria.santos@example.com',
            'display_name' => 'Maria C. Santos',
            'contact_number' => '0917 555 0199',
        ]);
    }

    public function test_user_can_register_without_middle_initial(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'last_name' => 'Dela Cruz',
            'first_name' => 'Juan',
            'middle_initial' => '',
            'email' => 'juan@example.com',
            'contact_number' => '+63 917 123 4567',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('user.middle_initial', '')
            ->assertJsonPath('user.display_name', 'Juan Dela Cruz');
    }

    public function test_register_validates_duplicate_email_contact_number_and_password_confirmation(): void
    {
        User::factory()->create(['email' => 'taken@example.com']);

        $response = $this->postJson('/api/v1/auth/register', [
            'last_name' => 'Reyes',
            'first_name' => 'Ana',
            'email' => 'taken@example.com',
            'contact_number' => '123',
            'password' => 'secret123',
            'password_confirmation' => 'mismatch',
        ]);

        $response
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['email', 'contact_number', 'password']);
    }

    public function test_user_can_login_fetch_me_and_logout_with_sanctum_bearer_token(): void
    {
        $user = User::factory()->create([
            'email' => 'alex@example.com',
            'password' => 'mysecret',
        ]);

        // Reject invalid password
        $this->postJson('/api/v1/auth/login', [
            'email' => 'alex@example.com',
            'password' => 'wrongpass',
        ])->assertUnprocessable()->assertJsonValidationErrors(['email']);

        // Valid login
        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'ALEX@example.com',
            'password' => 'mysecret',
        ]);

        $login
            ->assertOk()
            ->assertJsonPath('user.id', $user->id)
            ->assertJsonPath('user.email', 'alex@example.com');

        $token = (string) $login->json('token');
        $this->assertNotEmpty($token);

        // Unauthenticated /me fails with 401
        $this->getJson('/api/v1/auth/me')->assertUnauthorized();

        // Authenticated /me succeeds
        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id);

        // Logout revokes token
        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    public function test_demo_endpoint_is_disabled_by_default_and_works_idempotently_when_enabled(): void
    {
        // Disabled by default for production safety
        $this->postJson('/api/v1/auth/demo')->assertNotFound();
        $this->assertDatabaseCount('users', 0);

        // Explicitly enabled only when DEMO_AUTH_ENABLED=true
        config()->set('app.demo_enabled', true);

        $first = $this->postJson('/api/v1/auth/demo');
        $first
            ->assertOk()
            ->assertJsonPath('user.id', DatabaseSeeder::DEMO_USER_ID)
            ->assertJsonPath('user.email', DatabaseSeeder::DEMO_EMAIL)
            ->assertJsonPath('user.is_demo', true);

        $second = $this->postJson('/api/v1/auth/demo');
        $second
            ->assertOk()
            ->assertJsonPath('user.id', DatabaseSeeder::DEMO_USER_ID);

        $this->assertDatabaseCount('users', 1);
    }

    public function test_sanctum_token_expires_after_ten_minutes_of_inactivity(): void
    {
        $user = User::factory()->create([
            'email' => 'idle@example.com',
            'password' => 'mysecret',
        ]);

        $login = $this->postJson('/api/v1/auth/login', [
            'email' => 'idle@example.com',
            'password' => 'mysecret',
        ])->assertOk();

        $token = (string) $login->json('token');
        $accessToken = $user->tokens()->firstOrFail();

        // Still active at 5 minutes of inactivity
        $accessToken->forceFill(['last_used_at' => now()->subMinutes(5)])->save();
        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertOk()
            ->assertJsonPath('user.id', $user->id);

        // Expired and revoked once inactivity passes 10 minutes
        $accessToken->forceFill(['last_used_at' => now()->subMinutes(11)])->save();
        $this->app['auth']->forgetGuards();

        $this->withToken($token)
            ->getJson('/api/v1/auth/me')
            ->assertUnauthorized();

        $this->assertDatabaseCount('personal_access_tokens', 0);
    }
}
