<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\MorphMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class FieldWorkRequest extends Model
{
    use HasFactory, SoftDeletes;

    public const STATUS_PENDING = 'pending';
    public const STATUS_APPROVED = 'approved';
    public const STATUS_REJECTED = 'rejected';

    protected $fillable = [
        'user_id', 'department_id', 'office_id', 'title', 'destination', 'work_date', 'start_time',
        'expected_end_time', 'description', 'status', 'assigned_by', 'submitted_at', 'reviewed_by', 'reviewed_at',
        'review_comment',
    ];

    protected function casts(): array
    {
        return [
            'work_date' => 'date',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function assignedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_by');
    }

    public function assignmentTitle(): BelongsTo
    {
        return $this->belongsTo(AssignmentTitle::class);
    }

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function office(): BelongsTo
    {
        return $this->belongsTo(Office::class);
    }

    public function photos(): HasMany
    {
        return $this->hasMany(FieldWorkPhoto::class);
    }

    public function approvals(): MorphMany
    {
        return $this->morphMany(RequestApproval::class, 'requestable');
    }

    public function isPending(): bool
    {
        return $this->status === self::STATUS_PENDING;
    }

    public function scopeApprovedDepartmentAssignmentForAttendance($query, User $staff, string $date)
    {
        return $query
            ->where('user_id', $staff->id)
            ->where('department_id', $staff->department_id)
            ->whereDate('work_date', $date)
            ->where('status', self::STATUS_APPROVED)
            ->whereNotNull('assigned_by')
            ->whereHas('assignedBy', fn ($manager) => $manager
                ->where('level', User::LEVEL_DEPARTMENT)
                ->where('department_id', $staff->department_id));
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
