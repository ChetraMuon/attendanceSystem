<?php

namespace App\Http\Controllers;

use App\Models\StaffPosition;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class StaffPositionController extends Controller
{
    public function store(Request $request)
    {
        $actor = $request->user();

        if (! $actor->isDepartmentLevel()) {
            return $this->error('Only department managers can create staff positions.', 403);
        }

        $request->merge(['title' => trim((string) $request->input('title'))]);
        $data = $request->validate([
            'title' => [
                'required', 'string', 'max:100',
                Rule::unique('staff_positions', 'title')
                    ->where('department_id', $actor->department_id),
            ],
        ]);

        $position = StaffPosition::create([
            'department_id' => $actor->department_id,
            'created_by' => $actor->id,
            'title' => trim($data['title']),
            'is_active' => true,
        ]);

        ActivityLogger::log('staff_position.created', $actor->name.' created staff position '.$position->title, $position);

        return $this->success(
            $position->load('department:id,name'),
            'Staff position created.',
            null,
            201
        );
    }
}
