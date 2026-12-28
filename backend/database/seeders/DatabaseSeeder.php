<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    public const DEMO_USER_ID = '11111111-1111-4111-8111-111111111111';

    public const DEMO_EMAIL = 'demo@allocat.ph';

    public const DEMO_PASSWORD = 'demo1234';

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        User::query()->firstOrCreate(
            ['email' => self::DEMO_EMAIL],
            [
                'id' => self::DEMO_USER_ID,
                'first_name' => 'Alex',
                'middle_initial' => null,
                'last_name' => 'Reyes',
                'display_name' => 'Alex Reyes',
                'contact_number' => '0917 123 4567',
                'password' => self::DEMO_PASSWORD,
                'is_demo' => true,
                'onboarding_completed' => true,
            ]
        );
    }
}
