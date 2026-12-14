<?php

namespace App\Http\Controllers;

use App\Http\Requests\DepartmentRequest;
use App\Http\Resources\DepartmentResource;
use App\Models\Department;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;

class DepartmentController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);

        $query = Department::query()
            ->withCount(['offices', 'staff', 'users'])
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%"));
            })
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')));

        if ($actor->isDepartmentLevel() || $actor->isOfficeLevel() || $actor->isStaff()) {
            $query->whereKey($actor->department_id);
        }

        $departments = $query->orderBy('name')->paginate($perPage);

        return $this->paginated($departments, 'Departments loaded.', fn (Department $department) => new DepartmentResource($department));
    }

    public function store(DepartmentRequest $request)
    {
        $department = Department::create($request->validated());
        ActivityLogger::log('department.created', 'Created department '.$department->name, $department);

        return $this->success(new DepartmentResource($department->loadCount(['offices', 'staff', 'users'])), 'Department created successfully.', null, 201);
    }

    public function show(Request $request, Department $department)
    {
        $this->authorize('view', $department);

        return $this->success(new DepartmentResource($department->load(['offices' => fn ($q) => $q->withCount('staff')])->loadCount(['offices', 'staff', 'users'])));
    }

    public function update(DepartmentRequest $request, Department $department)
    {
        $this->authorize('update', $department);

        $department->update($request->validated());
        ActivityLogger::log('department.updated', 'Updated department '.$department->name, $department);

        return $this->success(new DepartmentResource($department->loadCount(['offices', 'staff', 'users'])), 'Department updated successfully.');
    }

    public function destroy(Department $department)
    {
        $this->authorize('delete', $department);

        if ($department->offices()->exists() || $department->users()->exists()) {
            return $this->error('This department still has offices or users. Deactivate it instead, or reassign its records first.', 422);
        }

        $name = $department->name;
        $department->delete();
        ActivityLogger::log('department.deleted', 'Deleted department '.$name, $department);

        return $this->success(null, 'Department deleted successfully.');
    }
}
