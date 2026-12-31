<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class ReceiptStorageService
{
    /**
     * Resolve the active receipt disk and whether it is durable cloud storage.
     *
     * @return array{disk: string, persistent: bool, configured: bool, provider_label: string}
     */
    public function status(): array
    {
        $disk = strtolower(trim((string) config('filesystems.receipt_disk', 'public'))) ?: 'public';

        if ($disk === 'azure') {
            $configured = ! empty(config('filesystems.disks.azure.connection_string'));

            return [
                'disk' => 'azure',
                'persistent' => true,
                'configured' => $configured,
                'provider_label' => $configured ? 'Azure Blob Storage' : 'Azure Blob (Missing Connection String)',
            ];
        }

        if ($disk === 's3') {
            $configured = ! empty(config('filesystems.disks.s3.key'))
                && ! empty(config('filesystems.disks.s3.secret'))
                && ! empty(config('filesystems.disks.s3.bucket'));

            return [
                'disk' => 's3',
                'persistent' => true,
                'configured' => $configured,
                'provider_label' => $configured ? 'Cloud Object Storage (S3/R2)' : 'S3/R2 (Missing Credentials)',
            ];
        }

        return [
            'disk' => 'public',
            'persistent' => false,
            'configured' => true,
            'provider_label' => 'Local Container Disk (Ephemeral)',
        ];
    }

    /**
     * Store a sanitized receipt image with strict MIME metadata on the active disk.
     *
     * @return array{id: string, path: string, url: string, disk: string, persistent: bool}
     */
    public function storeSanitized(
        string $userId,
        string $ext,
        string $mimeType,
        ?string $sanitizedBytes,
        UploadedFile $fallbackFile
    ): array {
        $info = $this->status();
        if ($info['persistent'] && ! $info['configured']) {
            throw new RuntimeException(
                "Cloud receipt storage ({$info['disk']}) is selected but credentials are not configured."
            );
        }

        $diskName = $info['disk'];
        $id = (string) Str::uuid();
        $path = "receipts/{$userId}/{$id}.{$ext}";
        $disk = Storage::disk($diskName);

        $options = [
            'visibility' => 'public',
            'mimetype' => $mimeType,
            'ContentType' => $mimeType,
            'CacheControl' => 'public, max-age=31536000, immutable',
        ];

        if ($sanitizedBytes !== null) {
            $ok = $disk->put($path, $sanitizedBytes, $options);
            if ($ok === false) {
                throw new RuntimeException('Could not write receipt image to storage.');
            }
        } else {
            $stored = $disk->putFileAs("receipts/{$userId}", $fallbackFile, "{$id}.{$ext}", $options);
            if ($stored === false) {
                throw new RuntimeException('Could not upload receipt image to storage.');
            }
        }

        $url = $this->resolvePublicUrl($diskName, $path);

        return [
            'id' => $id,
            'path' => $path,
            'url' => $url,
            'disk' => $diskName,
            'persistent' => $info['persistent'],
        ];
    }

    private function resolvePublicUrl(string $diskName, string $path): string
    {
        $disk = Storage::disk($diskName);

        // Support custom CDN / public bucket base URLs for R2/S3/Azure when configured
        if ($diskName === 'azure') {
            $baseUrl = rtrim((string) config('filesystems.disks.azure.url', ''), '/');
            if ($baseUrl !== '') {
                return $baseUrl.'/'.ltrim($path, '/');
            }
        } elseif ($diskName === 's3') {
            $baseUrl = rtrim((string) config('filesystems.disks.s3.url', ''), '/');
            if ($baseUrl !== '') {
                return $baseUrl.'/'.ltrim($path, '/');
            }
        }

        $url = $disk->url($path);
        if (! str_starts_with($url, 'http://') && ! str_starts_with($url, 'https://')) {
            $url = url($url);
        }

        return $url;
    }
}
