<?php

namespace App\Http\Controllers;

use App\Http\Requests\OfficeRequest;
use App\Http\Resources\OfficeResource;
use App\Models\Office;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;

class OfficeController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 15), 1), 100);

        $query = Office::query()
            ->with(['department:id,name,code'])
            ->withCount('staff')
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('name', 'like', "%{$search}%")->orWhere('code', 'like', "%{$search}%")->orWhere('city', 'like', "%{$search}%"));
            })
            ->when($request->filled('department_id'), fn ($q) => $q->where('department_id', $request->integer('department_id')))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')));

        if ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel() || $actor->isStaff()) {
            $query->whereKey($actor->office_id);
        }

        $offices = $query->orderBy('name')->paginate($perPage);

        return $this->paginated($offices, 'Offices loaded.', fn (Office $office) => new OfficeResource($office));
    }

    public function store(OfficeRequest $request)
    {
        $actor = $request->user();
        $data = $this->syncLegacySchedule($request->validated());

        if ($actor->isDepartmentLevel()) {
            if ((int) $data['department_id'] !== (int) $actor->department_id) {
                return $this->error('You can only create offices inside your own department.', 403);
            }
        } elseif (! $actor->isAdmin()) {
            return $this->error('You are not allowed to create offices.', 403);
        }

        $office = Office::create($data);
        ActivityLogger::log('office.created', 'Created office '.$office->name, $office);

        return $this->success(new OfficeResource($office->load('department')), 'Office created successfully.', null, 201);
    }

    public function show(Request $request, Office $office)
    {
        $this->authorize('view', $office);

        $office->load(['department', 'companyIpAddresses'])->loadCount('staff');

        return $this->success(new OfficeResource($office));
    }

    public function update(OfficeRequest $request, Office $office)
    {
        $this->authorize('update', $office);
        $data = $this->syncLegacySchedule($request->validated());

        if ($request->user()->isDepartmentLevel() && (int) $data['department_id'] !== (int) $request->user()->department_id) {
            return $this->error('You can only manage offices inside your own department.', 403);
        }

        $office->update($data);
        ActivityLogger::log('office.updated', 'Updated office '.$office->name, $office);

        return $this->success(new OfficeResource($office->load('department')), 'Office updated successfully.');
    }

    public function destroy(Office $office)
    {
        $this->authorize('delete', $office);

        if ($office->users()->exists()) {
            return $this->error('This office still has users assigned. Reassign them or deactivate the office instead.', 422);
        }

        $name = $office->name;
        $office->delete();
        ActivityLogger::log('office.deleted', 'Deleted office '.$name, $office);

        return $this->success(null, 'Office deleted successfully.');
    }

    private function syncLegacySchedule(array $data): array
    {
        if (! empty($data['morning_start_time'])) {
            $data['work_start_time'] = $data['morning_start_time'];
        }

        if (! empty($data['afternoon_end_time'])) {
            $data['work_end_time'] = $data['afternoon_end_time'];
        }

        return $data;
    }
}
