<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

class RootController extends Controller
{
    public function __invoke(): JsonResponse
    {
        return response()->json([
            'app' => 'Allocat API',
            'status' => 'ok',
            'version' => 'v1',
            'health' => '/api/v1/health',
        ]);
    }
}
