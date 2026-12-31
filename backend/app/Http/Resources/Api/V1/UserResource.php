<?php

namespace App\Http\Resources\Api\V1;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/**
 * @mixin User
 */
class UserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'email' => $this->email,
            'first_name' => $this->first_name,
            'middle_initial' => $this->middle_initial ?? '',
            'last_name' => $this->last_name,
            'display_name' => $this->display_name,
            'contact_number' => $this->contact_number,
            'google_linked' => $this->google_id !== null && $this->google_id !== '',
            'google_email' => $this->google_email,
            'avatar_url' => $this->avatar_url,
            'auth_provider' => $this->auth_provider ?? 'email',
            'has_password' => (bool) ($this->has_password ?? true),
            'google_last_synced_at' => $this->google_last_synced_at?->toISOString(),
            'is_demo' => (bool) $this->is_demo,
            'is_admin' => $this->when($this->isAdmin(), true),
            'email_verified' => $this->email_verified_at !== null,
            'email_verified_at' => $this->email_verified_at?->toISOString(),
            'terms_accepted_at' => $this->terms_accepted_at?->toISOString(),
            'terms_version' => $this->terms_version,
            'currency_code' => $this->currency_code,
            'tracker_preset' => $this->tracker_preset ?? 'GENERAL',
            'color_theme' => $this->color_theme ?? 'charcoal-emerald',
            'savings_target_percent' => (int) ($this->savings_target_percent ?? 20),
            'enabled_modules' => $this->enabled_modules,
            'allowance_cycle' => $this->allowance_cycle,
            'next_allowance_date' => $this->next_allowance_date,
            'rollover_mode' => $this->rollover_mode,
            'essential_daily_floor_cents' => (int) $this->essential_daily_floor_cents,
            'sweep_prompt_hour' => (int) $this->sweep_prompt_hour,
            'default_sweep_bucket_id' => $this->default_sweep_bucket_id,
            'simple_wallet_mode' => (bool) $this->simple_wallet_mode,
            'cycle_base_daily_cents' => $this->cycle_base_daily_cents !== null ? (int) $this->cycle_base_daily_cents : null,
            'yesterday_rollover_cents' => (int) ($this->yesterday_rollover_cents ?? 0),
            'last_rollover_date' => $this->last_rollover_date,
            'onboarding_completed' => (bool) $this->onboarding_completed,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
