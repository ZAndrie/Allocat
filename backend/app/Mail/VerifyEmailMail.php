<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class VerifyEmailMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public readonly string $displayName,
        public readonly string $verifyUrl,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            subject: 'Verify your Allocat email address',
        );
    }

    public function content(): Content
    {
        $safeName = e($this->displayName ?: 'there');
        $safeUrl = e($this->verifyUrl);

        $html = <<<HTML
<!doctype html>
<html>
<body style="margin:0;padding:24px;background:#FAFAFA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#18181B;">
  <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E4E4E7;border-radius:16px;padding:32px;">
    <p style="margin:0 0 18px;font-size:18px;font-weight:700;letter-spacing:-0.02em;">Allocat</p>
    <h1 style="margin:0 0 12px;font-size:22px;font-weight:600;line-height:1.25;">Verify your email address</h1>
    <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#52525B;">
      Hi {$safeName}, please confirm that this email address belongs to your Allocat account so you can recover your account if you ever forget your password.
    </p>
    <p style="margin:24px 0;">
      <a href="{$safeUrl}" style="display:inline-block;background:#059669;color:#FFFFFF;text-decoration:none;font-size:14px;font-weight:600;padding:12px 24px;border-radius:999px;">
        Verify email address
      </a>
    </p>
    <p style="margin:0;font-size:12px;line-height:1.6;color:#71717A;">
      This verification link expires in 24 hours. If you did not create an Allocat account, you can safely ignore this email.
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
