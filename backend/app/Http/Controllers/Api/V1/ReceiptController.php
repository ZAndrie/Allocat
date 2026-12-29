<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ReceiptController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'receipt' => ['required', 'file', 'image', 'mimes:jpeg,jpg,png,webp', 'max:1024'],
        ], [
            'receipt.required' => 'Please choose a receipt image to upload.',
            'receipt.image' => 'Receipt must be an image file (JPEG, PNG, or WebP).',
            'receipt.max' => 'Receipt image must be 1 MB or smaller.',
        ]);

        /** @var User $user */
        $user = $request->user();
        $file = $request->file('receipt');
        $diskName = (string) config('filesystems.receipt_disk', 'public');
        $id = (string) Str::uuid();
        $mimeExt = strtolower((string) ($file->extension() ?: 'jpg'));
        $ext = in_array($mimeExt, ['jpg', 'jpeg', 'png', 'webp'], true) ? $mimeExt : 'jpg';
        $path = "receipts/{$user->id}/{$id}.{$ext}";

        $disk = Storage::disk($diskName);
        $disk->putFileAs("receipts/{$user->id}", $file, "{$id}.{$ext}", ['visibility' => 'public']);

        $url = $disk->url($path);
        if (! str_starts_with($url, 'http://') && ! str_starts_with($url, 'https://')) {
            $url = url($url);
        }

        return response()->json([
            'id' => $id,
            'path' => $path,
            'receipt_remote_url' => $url,
        ], 201);
    }
}
