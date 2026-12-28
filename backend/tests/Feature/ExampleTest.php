<?php

namespace Tests\Feature;

use Tests\TestCase;

class ExampleTest extends TestCase
{
    public function test_the_application_returns_a_successful_response(): void
    {
        $response = $this->get('/');

        $response
            ->assertOk()
            ->assertJson([
                'app' => 'Allocat API',
                'status' => 'ok',
                'version' => 'v1',
                'health' => '/api/v1/health',
            ]);
    }
}
