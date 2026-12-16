<?php

namespace App\Http\Controllers;

use App\Http\Resources\ActivityLogResource;
use App\Models\ActivityLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

class ActivityLogController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 25), 1), 100);

        $query = ActivityLog::query()
            ->with(['user:id,name,email,avatar_path,level,office_id,department_id', 'user.roles.permissions', 'user.directPermissions'])
            ->when($request->filled('action'), fn ($q) => $q->where('action', 'like', '%'.$request->string('action')->toString().'%'))
            ->when($request->filled('user_id'), fn ($q) => $q->where('user_id', $request->integer('user_id')))
            ->when($request->filled('date_from'), fn ($q) => $q->where('created_at', '>=', Carbon::parse($request->date('date_from'))->startOfDay()))
            ->when($request->filled('date_to'), fn ($q) => $q->where('created_at', '<=', Carbon::parse($request->date('date_to'))->endOfDay()))
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('description', 'like', "%{$search}%")->orWhere('ip_address', 'like', "%{$search}%"));
            });

        if ($actor->isDepartmentLevel()) {
            $query->whereHas('user', fn ($q) => $q->where('department_id', $actor->department_id));
        } elseif ($actor->isOfficeLevel()) {
            $query->whereHas('user', fn ($q) => $q->where('office_id', $actor->office_id));
        } elseif ($actor->isStaff()) {
            $query->where('user_id', $actor->id);
        }

        $logs = $query->latest()->paginate($perPage);

        return $this->paginated($logs, 'Activity logs loaded.', fn (ActivityLog $log) => new ActivityLogResource($log));
    }
}
