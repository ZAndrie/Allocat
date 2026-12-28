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
            'is_demo' => (bool) $this->is_demo,
            'currency_code' => $this->currency_code,
            'allowance_cycle' => $this->allowance_cycle,
            'next_allowance_date' => $this->next_allowance_date,
            'rollover_mode' => $this->rollover_mode,
            'essential_daily_floor_cents' => (int) $this->essential_daily_floor_cents,
            'sweep_prompt_hour' => (int) $this->sweep_prompt_hour,
            'simple_wallet_mode' => (bool) $this->simple_wallet_mode,
            'onboarding_completed' => (bool) $this->onboarding_completed,
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
