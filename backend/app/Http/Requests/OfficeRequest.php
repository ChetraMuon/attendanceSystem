<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class OfficeRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $office = $this->route('office');

        return [
            'department_id' => ['required', 'integer', 'exists:departments,id'],
            'name' => ['required', 'string', 'max:120'],
            'code' => ['required', 'string', 'max:40', 'alpha_dash', 'unique:offices,code,'.($office?->id ?? 'NULL')],
            'address' => ['nullable', 'string', 'max:500'],
            'city' => ['nullable', 'string', 'max:100'],
            'phone' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:150'],
            'work_start_time' => ['nullable', 'date_format:H:i'],
            'work_end_time' => ['nullable', 'date_format:H:i'],
            'morning_start_time' => ['required', 'date_format:H:i'],
            'morning_end_time' => ['required', 'date_format:H:i', 'after:morning_start_time'],
            'afternoon_start_time' => ['required', 'date_format:H:i', 'after_or_equal:morning_end_time'],
            'afternoon_end_time' => ['required', 'date_format:H:i', 'after:afternoon_start_time'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }

    public function attributes(): array
    {
        return [
            'morning_start_time' => 'morning start time',
            'morning_end_time' => 'morning end time',
            'afternoon_start_time' => 'afternoon start time',
            'afternoon_end_time' => 'afternoon end time',
        ];
    }
}
