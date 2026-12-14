<?php

namespace App\Http\Controllers;

use App\Http\Requests\CompanyIpRequest;
use App\Http\Resources\CompanyIpAddressResource;
use App\Models\CompanyIpAddress;
use App\Models\Office;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;

class CompanyIpController extends Controller
{
    public function index(Request $request)
    {
        $actor = $request->user();
        $perPage = min(max((int) $request->integer('per_page', 20), 1), 100);

        $query = CompanyIpAddress::query()
            ->with(['office:id,name,code,department_id', 'department:id,name,code'])
            ->when($request->filled('search'), function ($query) use ($request) {
                $search = $request->string('search')->toString();
                $query->where(fn ($q) => $q->where('label', 'like', "%{$search}%")->orWhere('ip_address', 'like', "%{$search}%"));
            })
            ->when($request->filled('office_id'), fn ($q) => $q->where('office_id', $request->integer('office_id')))
            ->when($request->filled('is_active'), fn ($q) => $q->where('is_active', $request->boolean('is_active')));

        if ($actor->isDepartmentLevel()) {
            $query->where('department_id', $actor->department_id);
        } elseif ($actor->isOfficeLevel()) {
            $query->where('office_id', $actor->office_id);
        } elseif (! $actor->isAdmin()) {
            $query->whereRaw('1 = 0');
        }

        $ips = $query->latest()->paginate($perPage);

        return $this->paginated($ips, 'Authorized IP addresses loaded.', fn (CompanyIpAddress $ip) => new CompanyIpAddressResource($ip));
    }

    public function store(CompanyIpRequest $request)
    {
        $actor = $request->user();
        $data = $request->validated();
        $organization = $this->resolveOrganization($actor, $data);

        $ip = CompanyIpAddress::create(array_merge($data, $organization, [
            'created_by' => $actor->id,
            'is_active' => $data['is_active'] ?? true,
        ]));

        ActivityLogger::log('company_ip.created', 'Added authorized IP '.$ip->ip_address, $ip);

        return $this->success(new CompanyIpAddressResource($ip->load(['office', 'department'])), 'Authorized IP address added.', null, 201);
    }

    public function show(Request $request, CompanyIpAddress $companyIp)
    {
        $this->assertInScope($request->user(), $companyIp);

        return $this->success(new CompanyIpAddressResource($companyIp->load(['office', 'department'])));
    }

    public function update(CompanyIpRequest $request, CompanyIpAddress $companyIp)
    {
        $actor = $request->user();
        $this->assertInScope($actor, $companyIp);

        $data = $request->validated();
        $organization = $this->resolveOrganization($actor, $data);

        $companyIp->update(array_merge($data, $organization));

        ActivityLogger::log('company_ip.updated', 'Updated authorized IP '.$companyIp->ip_address, $companyIp);

        return $this->success(new CompanyIpAddressResource($companyIp->fresh()->load(['office', 'department'])), 'Authorized IP address updated.');
    }

    public function destroy(Request $request, CompanyIpAddress $companyIp)
    {
        $actor = $request->user();
        $this->assertInScope($actor, $companyIp);

        $companyIp->delete();
        ActivityLogger::log('company_ip.deleted', 'Deleted authorized IP '.$companyIp->ip_address, $companyIp);

        return $this->success(null, 'Authorized IP address removed.');
    }

    private function assertInScope(User $actor, CompanyIpAddress $ip): void
    {
        if ($actor->isAdmin()) {
            return;
        }

        if ($actor->isDepartmentLevel() && $ip->department_id === $actor->department_id) {
            return;
        }

        if ($actor->isOfficeLevel() && $ip->office_id === $actor->office_id) {
            return;
        }

        abort(403, 'This IP address is outside your organization scope.');
    }

    /**
     * @return array{department_id: int|null, office_id: int|null}
     */
    private function resolveOrganization(User $actor, array $data): array
    {
        $officeId = isset($data['office_id']) ? (int) $data['office_id'] : null;
        $departmentId = isset($data['department_id']) ? (int) $data['department_id'] : null;

        if ($actor->isDepartmentLevel()) {
            $departmentId = (int) $actor->department_id;
        } elseif ($actor->isOfficeLevel()) {
            $officeId = (int) $actor->office_id;
            $departmentId = $actor->department_id ? (int) $actor->department_id : null;
        }

        if ($officeId) {
            $office = Office::findOrFail($officeId);
            $departmentId = (int) $office->department_id;

            if ($actor->isDepartmentLevel() && $departmentId !== (int) $actor->department_id) {
                abort(403, 'The selected office is outside your department.');
            }

            if ($actor->isOfficeLevel() && $officeId !== (int) $actor->office_id) {
                abort(403, 'You can only manage IP rules for your own office.');
            }
        }

        return ['department_id' => $departmentId, 'office_id' => $officeId];
    }
}
