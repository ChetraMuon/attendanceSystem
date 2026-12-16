<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class FieldWorkStoreRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $rules = [];
        if (! $this->user()?->isStaff()) {
            $rules['user_id'] = ['required', 'integer', 'exists:users,id'];
            $rules['assignment_title_id'] = ['required', 'integer', 'exists:assignment_titles,id'];
        }

        return [
            ...$rules,
            'title' => ['nullable', 'string', 'max:150'],
            'destination' => ['required', 'string', 'max:255'],
            'work_date' => ['required', 'date', 'after_or_equal:today'],
            'start_time' => ['required', 'date_format:H:i'],
            'expected_end_time' => ['required', 'date_format:H:i', 'after:start_time'],
            'description' => ['nullable', 'string', 'max:2000'],
            'photos' => ['nullable', 'array', 'max:3'],
            'photos.*' => ['image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ];
    }
}
