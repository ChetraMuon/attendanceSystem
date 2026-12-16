<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Collection;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    public const LEVEL_ADMIN = 'admin';
    public const LEVEL_DEPARTMENT = 'department';
    public const LEVEL_OFFICE = 'office';
    public const LEVEL_STAFF = 'staff';

    protected $fillable = [
        'name', 'email', 'username', 'password', 'level', 'department_id', 'office_id', 'staff_position_id',
        'employee_code', 'job_title', 'phone', 'avatar_path', 'is_active', 'last_login_at',
    ];

    protected $hidden = [
        'password', 'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
        ];
    }

    protected ?Collection $permissionSlugCache = null;

    public function department(): BelongsTo
    {
        return $this->belongsTo(Department::class);
    }

    public function office(): BelongsTo
    {
        return $this->belongsTo(Office::class);
    }

    public function staffPosition(): BelongsTo
    {
        return $this->belongsTo(StaffPosition::class);
    }

    public function staffProfile(): HasOne
    {
        return $this->hasOne(StaffProfile::class);
    }

    public function roles(): BelongsToMany
    {
        return $this->belongsToMany(Role::class, 'user_roles')->withTimestamps();
    }

    public function directPermissions(): BelongsToMany
    {
        return $this->belongsToMany(Permission::class, 'user_permissions')
            ->withPivot('granted')->withTimestamps();
    }

    public function attendances(): HasMany
    {
        return $this->hasMany(Attendance::class);
    }

    public function todayAttendance(): HasOne
    {
        return $this->hasOne(Attendance::class)->whereDate('attendance_date', now()->toDateString());
    }

    public function permissionRequests(): HasMany
    {
        return $this->hasMany(PermissionRequest::class);
    }

    public function fieldWorkRequests(): HasMany
    {
        return $this->hasMany(FieldWorkRequest::class);
    }

    public function isAdmin(): bool
    {
        return $this->level === self::LEVEL_ADMIN;
    }

    public function isDepartmentLevel(): bool
    {
        return $this->level === self::LEVEL_DEPARTMENT;
    }

    public function isOfficeLevel(): bool
    {
        return $this->level === self::LEVEL_OFFICE;
    }

    public function isStaff(): bool
    {
        return $this->level === self::LEVEL_STAFF;
    }

    public function permissionSlugs(): Collection
    {
        if ($this->permissionSlugCache !== null) {
            return $this->permissionSlugCache;
        }

        if ($this->isAdmin()) {
            return $this->permissionSlugCache = Permission::query()->pluck('slug');
        }

        $roles = $this->relationLoaded('roles')
            ? $this->roles
            : $this->roles()->with('permissions')->get();

        $slugs = $roles
            ->flatMap(fn (Role $role) => $role->permissions->pluck('slug'))
            ->unique();

        $overrides = $this->relationLoaded('directPermissions')
            ? $this->directPermissions
            : $this->directPermissions()->get();
        foreach ($overrides as $permission) {
            if ($permission->pivot->granted) {
                $slugs->push($permission->slug);
            } else {
                $slugs = $slugs->reject(fn ($slug) => $slug === $permission->slug);
            }
        }

        return $this->permissionSlugCache = $slugs->unique()->values();
    }

    public function hasPermission(string $slug): bool
    {
        return $this->permissionSlugs()->contains($slug);
    }

    public function hasAnyPermission(array $slugs): bool
    {
        return collect($slugs)->contains(fn ($slug) => $this->hasPermission($slug));
    }

    public function roleNames(): Collection
    {
        return $this->roles->pluck('name');
    }

    public function scopeVisibleTo($query, User $actor)
    {
        return match ($actor->level) {
            self::LEVEL_ADMIN => $query,
            self::LEVEL_DEPARTMENT => $query->where('department_id', $actor->department_id),
            self::LEVEL_OFFICE => $query->where('office_id', $actor->office_id),
            default => $query->whereKey($actor->id),
        };
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true);
    }

    public function avatarUrl(): ?string
    {
        if (! $this->avatar_path) {
            return null;
        }

        return '/api/users/'.$this->id.'/avatar?v='.substr(md5($this->avatar_path), 0, 10);
    }
}
