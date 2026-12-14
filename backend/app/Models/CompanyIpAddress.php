<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\SoftDeletes;

class CompanyIpAddress extends Model
{
    use HasFactory, SoftDeletes;

    protected $fillable = [
        'label', 'ip_address', 'office_id', 'department_id', 'created_by', 'is_active', 'notes',
    ];

    protected function casts(): array
    {
        return ['is_active' => 'boolean'];
    }

    public function office(): BelongsTo
    {
        return $this->belongsTo(Office::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Determine whether an IP (or a CIDR subnet) contains the given address.
     */
    public function matches(string $ip): bool
    {
        $rule = trim($this->ip_address);

        if ($ip === '') {
            return false;
        }

        if (! str_contains($rule, '/')) {
            $rule = filter_var($rule, FILTER_VALIDATE_IP);
            $ip = filter_var($ip, FILTER_VALIDATE_IP);

            return $rule !== false && $ip !== false && $rule === $ip;
        }

        [$subnet, $prefix] = array_pad(explode('/', $rule, 2), 2, null);
        $subnet = filter_var($subnet, FILTER_VALIDATE_IP);
        $ipVerified = filter_var($ip, FILTER_VALIDATE_IP);

        if ($subnet === false || $ipVerified === false || ! is_numeric($prefix)) {
            return false;
        }

        $subnetBin = inet_pton($subnet);
        $ipBin = inet_pton($ipVerified);

        if ($subnetBin === false || $ipBin === false || strlen($subnetBin) !== strlen($ipBin)) {
            return false;
        }

        $bits = strlen($subnetBin) * 8;
        $prefix = (int) $prefix;

        if ($prefix < 0 || $prefix > $bits) {
            return false;
        }

        $fullBytes = intdiv($prefix, 8);
        $remainingBits = $prefix % 8;

        if ($fullBytes > 0 && substr($ipBin, 0, $fullBytes) !== substr($subnetBin, 0, $fullBytes)) {
            return false;
        }

        if ($remainingBits > 0) {
            $mask = (0xFF << (8 - $remainingBits)) & 0xFF;

            if ((ord($ipBin[$fullBytes]) & $mask) !== (ord($subnetBin[$fullBytes]) & $mask)) {
                return false;
            }
        }

        return true;
    }

    /**
     * IP rules that apply to a user's office/department, plus global rules.
     */
    public function scopeApplicableTo($query, User $user)
    {
        return $query->where('is_active', true)->where(function ($query) use ($user) {
            $query->where(function ($q) {
                $q->whereNull('office_id')->whereNull('department_id');
            });

            if ($user->office_id) {
                $query->orWhere('office_id', $user->office_id);
            }

            if ($user->department_id) {
                $query->orWhere(function ($q) use ($user) {
                    $q->whereNull('office_id')->where('department_id', $user->department_id);
                });
            }
        });
    }
}
