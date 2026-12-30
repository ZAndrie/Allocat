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
        $realPath = $file?->getRealPath();

        if (! $file || ! is_string($realPath) || ! is_file($realPath)) {
            return response()->json(['message' => 'Uploaded receipt could not be read.'], 422);
        }

        // Verify actual image header bytes & guard against decompression bombs
        $imageInfo = @getimagesize($realPath);
        $allowedTypes = [IMAGETYPE_JPEG, IMAGETYPE_PNG, IMAGETYPE_WEBP];
        if (
            $imageInfo === false ||
            ! in_array($imageInfo[2], $allowedTypes, true) ||
            $imageInfo[0] < 1 ||
            $imageInfo[1] < 1 ||
            $imageInfo[0] > 4096 ||
            $imageInfo[1] > 4096
        ) {
            return response()->json([
                'message' => 'Receipt must be a valid JPEG, PNG, or WebP image (max 4096×4096).',
            ], 422);
        }

        $ext = match ($imageInfo[2]) {
            IMAGETYPE_PNG => 'png',
            IMAGETYPE_WEBP => 'webp',
            default => 'jpg',
        };

        $diskName = (string) config('filesystems.receipt_disk', 'public');
        $id = (string) Str::uuid();
        $path = "receipts/{$user->id}/{$id}.{$ext}";
        $disk = Storage::disk($diskName);

        // Re-encode via GD when available to strip EXIF GPS/camera metadata and trailing polyglot bytes
        $sanitizedBytes = $this->reencodeCleanImage($realPath, $imageInfo[2]);
        if ($sanitizedBytes !== null) {
            $disk->put($path, $sanitizedBytes, ['visibility' => 'public']);
        } else {
            $disk->putFileAs("receipts/{$user->id}", $file, "{$id}.{$ext}", ['visibility' => 'public']);
        }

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

    private function reencodeCleanImage(string $realPath, int $imageType): ?string
    {
        if (! function_exists('imagecreatefromstring')) {
            return null;
        }

        $raw = @file_get_contents($realPath);
        if (! is_string($raw) || $raw === '') {
            return null;
        }

        $img = @imagecreatefromstring($raw);
        if ($img === false) {
            return null;
        }

        ob_start();
        $ok = match ($imageType) {
            IMAGETYPE_PNG => imagepng($img, null, 6),
            IMAGETYPE_WEBP => function_exists('imagewebp') ? imagewebp($img, null, 85) : imagejpeg($img, null, 85),
            default => imagejpeg($img, null, 85),
        };
        $clean = ob_get_clean();
        imagedestroy($img);

        return $ok && is_string($clean) && $clean !== '' ? $clean : null;
    }
}
