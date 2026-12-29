<?php

use App\Http\Controllers\Api\V1\RootController;
use Illuminate\Support\Facades\Route;

// Headless API root response (keeps Azure Container Apps & App Service probes fast with 200 OK)
Route::get('/', RootController::class);
