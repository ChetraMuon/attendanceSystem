<?php

namespace App\Http\Controllers;

use App\Http\Resources\UserResource;
use App\Models\User;
use App\Services\ActivityLogger;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AvatarController extends Controller
{
    private const PROFILE_RELATIONS = [
        'department', 'office', 'staffProfile', 'roles.permissions', 'directPermissions',
    ];

    public function show(Request $request, User $user)
    {
        $this->authorize('view', $user);

        $disk = Storage::disk('local');

        if (! $user->avatar_path || ! $disk->exists($user->avatar_path)) {
            return $this->error('Profile photo not found.', 404);
        }

        return response()->file($disk->path($user->avatar_path), [
            'Content-Type' => $disk->mimeType($user->avatar_path) ?: 'image/jpeg',
            'Cache-Control' => 'private, max-age=300',
        ]);
    }

    public function store(Request $request)
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $user = $request->user();
        $disk = Storage::disk('local');
        $path = $request->file('avatar')->store('avatars/'.$user->id, 'local');
        $previous = $user->avatar_path;

        $user->forceFill(['avatar_path' => $path])->save();

        if ($previous && $previous !== $path) {
            $disk->delete($previous);
        }

        ActivityLogger::log('profile.avatar_updated', $user->name.' updated their profile photo', $user);

        return $this->success(
            new UserResource($user->fresh()->load(self::PROFILE_RELATIONS)),
            'Profile photo updated successfully.'
        );
    }

    public function destroy(Request $request)
    {
        $user = $request->user();
        $previous = $user->avatar_path;

        if ($previous) {
            $user->forceFill(['avatar_path' => null])->save();
            Storage::disk('local')->delete($previous);

            ActivityLogger::log('profile.avatar_removed', $user->name.' removed their profile photo', $user);
        }

        return $this->success(
            new UserResource($user->fresh()->load(self::PROFILE_RELATIONS)),
            $previous ? 'Profile photo removed successfully.' : 'No profile photo to remove.'
        );
    }
}
