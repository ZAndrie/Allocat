<?php

namespace Tests\Feature\Api\V1;

use App\Models\User;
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
            'accepted_terms' => true,
            'terms_version' => '2026-12-31',
        ]);

        $response
            ->assertCreated()
            ->assertJsonStructure(['token', 'user' => ['id', 'email', 'first_name', 'middle_initial', 'last_name', 'display_name', 'contact_number', 'terms_accepted_at', 'terms_version']])
            ->assertJsonPath('user.email', 'maria.santos@example.com')
            ->assertJsonPath('user.first_name', 'Maria')
            ->assertJsonPath('user.middle_initial', 'C')
            ->assertJsonPath('user.last_name', 'Santos')
            ->assertJsonPath('user.display_name', 'Maria C. Santos')
            ->assertJsonPath('user.contact_number', '0917 555 0199')
            ->assertJsonPath('user.terms_version', '2026-12-31')
            ->assertJsonPath('user.is_demo', false);

        $userId = (string) $response->json('user.id');
        $this->assertTrue(Str::isUuid($userId));

        $this->assertDatabaseHas('users', [
            'id' => $userId,
            'email' => 'maria.santos@example.com',
            'display_name' => 'Maria C. Santos',
            'contact_number' => '0917 555 0199',
            'terms_version' => '2026-12-31',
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
            'accepted_terms' => true,
        ]);

        $response
            ->assertCreated()
            ->assertJsonPath('user.middle_initial', '')
            ->assertJsonPath('user.display_name', 'Juan Dela Cruz');
    }

    public function test_register_requires_terms_acceptance_and_supports_redirect_to_login_mode(): void
    {
        // Reject when accepted_terms is missing or false
        $this->postJson('/api/v1/auth/register', [
            'last_name' => 'Reyes',
            'first_name' => 'Ana',
            'email' => 'ana@example.com',
            'contact_number' => '09171234567',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'accepted_terms' => false,
        ])->assertUnprocessable()->assertJsonValidationErrors(['accepted_terms']);

        // Succeeds with accepted_terms=true & auto_login=false without creating an active token
        $reg = $this->postJson('/api/v1/auth/register', [
            'last_name' => 'Reyes',
            'first_name' => 'Ana',
            'email' => 'ana@example.com',
            'contact_number' => '09171234567',
            'password' => 'secret123',
            'password_confirmation' => 'secret123',
            'accepted_terms' => true,
            'terms_version' => '2026-12-31',
            'auto_login' => false,
        ]);

        $reg->assertCreated()
            ->assertJsonPath('token', null)
            ->assertJsonPath('user.terms_version', '2026-12-31');

        $this->assertNotNull($reg->json('user.terms_accepted_at'));
        $this->assertDatabaseCount('personal_access_tokens', 0);

        // User can then sign in cleanly via /login
        $this->postJson('/api/v1/auth/login', [
            'email' => 'ana@example.com',
            'password' => 'secret123',
        ])->assertOk()->assertJsonPath('user.email', 'ana@example.com');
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
            ->assertJsonValidationErrors(['email', 'contact_number', 'password', 'accepted_terms']);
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

        // Logout revokes token cleanly
        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();

        $this->assertDatabaseCount('personal_access_tokens', 0);

        // Calling logout again with an already-revoked or expired token is idempotent (200 OK, no 401 noise)
        $this->withToken($token)
            ->postJson('/api/v1/auth/logout')
            ->assertOk();
    }

    public function test_demo_endpoint_is_removed(): void
    {
        $this->postJson('/api/v1/auth/demo')->assertNotFound();
        $this->assertDatabaseCount('users', 0);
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
