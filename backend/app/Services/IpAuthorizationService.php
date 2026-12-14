<?php

namespace App\Services;

use App\Models\CompanyIpAddress;
use App\Models\User;

class IpAuthorizationService
{
    /**
     * Return the matched authorized IP rule, or null when the client is not allowed.
     */
    public function matchedRule(User $user, string $clientIp): ?CompanyIpAddress
    {
        if (filter_var($clientIp, FILTER_VALIDATE_IP) === false) {
            return null;
        }

        return CompanyIpAddress::query()
            ->applicableTo($user)
            ->orderByRaw('office_id IS NULL')
            ->get()
            ->first(fn (CompanyIpAddress $rule) => $rule->matches($clientIp));
    }

    public function isAuthorized(User $user, string $clientIp): bool
    {
        return $this->matchedRule($user, $clientIp) !== null;
    }
}
