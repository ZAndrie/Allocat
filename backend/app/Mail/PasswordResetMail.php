<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class PasswordResetMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $displayName,
        public readonly string $resetUrl,
        public readonly int $expiresMinutes = 60,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Reset your Allocat password',
        );
    }

    public function content(): Content
    {
        $safeName = e($this->displayName ?: 'there');
        $safeUrl = e($this->resetUrl);
        $mins = $this->expiresMinutes;

        $html = <<<HTML
<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#FAFAFA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181B;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:16px;padding:32px;">
    <p style="margin:0 0 18px;font-size:18px;font-weight:700;letter-spacing:-0.02em;">Allocat</p>
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;line-height:1.25;">Reset your password</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#52525B;">
      Hi {$safeName}, we received a request to reset the password for your Allocat account. Click the button below to choose a new password.
    </p>
    <p style="margin:24px 0;">
      <a href="{$safeUrl}" style="display:inline-block;background:#18181B;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:999px;">
        Choose a new password
      </a>
    </p>
    <p style="margin:0 0 12px;font-size:12px;line-height:1.6;color:#71717A;">
      This link expires in {$mins} minutes. Resetting your password will automatically sign out all other active devices.
    </p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:#71717A;">
      If you didn't request this, you can safely ignore this email — your password will stay unchanged.
    </p>
  </div>
</body>
</html>
HTML;

        return new Content(
            htmlString: $html,
        );
    }
}
