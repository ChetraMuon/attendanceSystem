<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PermissionPhoto extends Model
{
    use HasFactory;

    protected $fillable = ['permission_request_id', 'path', 'original_name', 'mime_type', 'size'];

    protected $hidden = ['path'];

    public function permissionRequest(): BelongsTo
    {
        return $this->belongsTo(PermissionRequest::class);
    }

    public function url(): string
    {
        return '/api/permission-requests/'.$this->permission_request_id.'/photos/'.$this->id;
    }
}
