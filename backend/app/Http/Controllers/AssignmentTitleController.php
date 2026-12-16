<?php

namespace App\Http\Controllers;

use App\Models\AssignmentTitle;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AssignmentTitleController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $query = AssignmentTitle::query()
            ->where('is_active', true)
            ->with('department:id,name')
            ->orderBy('title');

        if ($actor->isDepartmentLevel() || $actor->isOfficeLevel() || $actor->isStaff()) {
            $query->where('department_id', $actor->department_id);
        }

        return $this->success(
            $query->get(['id', 'department_id', 'title', 'is_active']),
            'Assignment titles loaded.'
        );
    }

    public function store(Request $request)
    {
        $actor = $request->user();

        if (! $actor->isDepartmentLevel()) {
            return $this->error('Only department managers can create assignment titles.', 403);
        }

        $data = $request->validate([
            'title' => [
                'required', 'string', 'max:150',
                Rule::unique('assignment_titles', 'title')
                    ->where('department_id', $actor->department_id),
            ],
        ]);

        $assignmentTitle = AssignmentTitle::create([
            'department_id' => $actor->department_id,
            'title' => trim($data['title']),
            'created_by' => $actor->id,
            'is_active' => true,
        ]);

        ActivityLogger::log('assignment_title.created', $actor->name.' created assignment title '.$assignmentTitle->title, $assignmentTitle);

        return $this->success(
            $assignmentTitle->load('department:id,name'),
            'Assignment title created.',
            null,
            201
        );
    }

    public function destroy(Request $request, AssignmentTitle $assignmentTitle)
    {
        $actor = $request->user();

        if (! $actor->isDepartmentLevel() || (int) $assignmentTitle->department_id !== (int) $actor->department_id) {
            return $this->error('You can only remove assignment titles from your department.', 403);
        }

        $title = $assignmentTitle->title;
        $assignmentTitle->delete();
        ActivityLogger::log('assignment_title.deleted', $actor->name.' removed assignment title '.$title, $assignmentTitle);

        return $this->success(null, 'Assignment title removed.');
    }
}
