<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class FieldWorkPhoto extends Model
{
    use HasFactory;

    protected $fillable = ['field_work_request_id', 'path', 'original_name', 'mime_type', 'size'];

    protected $hidden = ['path'];

    public function fieldWorkRequest(): BelongsTo
    {
        return $this->belongsTo(FieldWorkRequest::class);
    }

    public function url(): string
    {
        return '/api/field-work/'.$this->field_work_request_id.'/photos/'.$this->id;
    }
}
