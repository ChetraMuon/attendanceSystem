<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;

class OrganizationScope
{
    /**
     * Apply the authenticated actor's organizational boundary to a query.
     */
    public static function apply(Builder $query, $actor, string $departmentColumn = 'department_id', string $officeColumn = 'office_id'): Builder
    {
        return match ($actor->level) {
            'admin' => $query,
            'department' => $query->where($departmentColumn, $actor->department_id),
            'office' => $query->where($officeColumn, $actor->office_id),
            default => $query->where('user_id', $actor->id),
        };
    }
}
