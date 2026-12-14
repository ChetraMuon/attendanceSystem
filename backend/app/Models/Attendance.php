<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Attendance extends Model
{
    use HasFactory;

    protected $fillable = [
        'user_id', 'department_id', 'office_id', 'attendance_date', 'check_in_at', 'check_out_at',
        'check_in_ip', 'check_out_ip', 'check_in_at_2', 'check_out_at_2',
        'check_in_ip_2', 'check_out_ip_2', 'status', 'late_minutes', 'worked_minutes', 'notes',
    ];

    protected function casts(): array
    {
        return [
            'attendance_date' => 'date',
            'check_in_at' => 'datetime',
            'check_out_at' => 'datetime',
            'check_in_at_2' => 'datetime',
            'check_out_at_2' => 'datetime',
            'late_minutes' => 'integer',
            'worked_minutes' => 'integer',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function office(): BelongsTo
    {
        return $this->belongsTo(Office::class);
    }

    public function locations(): HasMany
    {
        return $this->hasMany(AttendanceLocation::class);
    }

    public function getWorkedHoursAttribute(): float
    {
        return round($this->worked_minutes / 60, 2);
    }

    public function scopeForScope($query, User $actor)
    {
        return match ($actor->level) {
            User::LEVEL_ADMIN => $query,
            User::LEVEL_DEPARTMENT => $query->where('department_id', $actor->department_id),
            User::LEVEL_OFFICE => $query->where('office_id', $actor->office_id),
            default => $query->where('user_id', $actor->id),
        };
    }
}
