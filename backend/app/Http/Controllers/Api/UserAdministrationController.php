<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditService;
use App\Services\UserDeletionService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class UserAdministrationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditService $audit, private readonly UserDeletionService $deletions) {}

    public function update(Request $request, User $user): JsonResponse
    {
        $data = $request->validate(['name' => ['sometimes', 'string', 'max:50'], 'email' => ['sometimes', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->user_id, 'user_id')], 'password' => ['sometimes', 'string', 'min:8'], 'status' => ['sometimes', Rule::in(['0', '1'])]]);
        $old = $user->toArray();
        $user->update($data + ['updated_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'update_user', $user, null, $old, $user->fresh()->toArray());

        return $this->success($user->fresh('roles'), 'User updated');
    }

    public function deactivate(Request $request, User $user): JsonResponse
    {
        abort_if($user->is($request->user()), 422, 'You cannot deactivate your own account.');
        $old = $user->toArray();
        $user->update(['status' => '0', 'updated_by' => $request->user()->user_id]);
        $user->tokens()->delete();
        $this->audit->record($request->user(), 'deactivate_user', $user, null, $old, $user->fresh()->toArray());

        return $this->success($user->fresh(), 'User deactivated and sessions terminated');
    }

    public function reactivate(Request $request, User $user): JsonResponse
    {
        $old = $user->toArray();
        $user->update(['status' => '1', 'updated_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), 'reactivate_user', $user, null, $old, $user->fresh()->toArray());

        return $this->success($user->fresh(), 'User reactivated');
    }

    public function destroy(Request $request, User $user): JsonResponse
    {
        abort_if($user->is($request->user()), 422, 'You cannot permanently delete your own account.');
        if ($user->status !== '0') {
            throw ValidationException::withMessages(['user' => ['Deactivate the account before permanently deleting it.']]);
        }

        $dependencies = $this->deletions->dependencies($user);
        if ($dependencies !== []) {
            throw ValidationException::withMessages([
                'user' => ['This user has system history and cannot be permanently deleted. Deactivate the account instead.'],
                'dependencies' => collect($dependencies)->map(fn ($count, $area) => "{$area}: {$count}")->values()->all(),
            ]);
        }

        $snapshot = $user->toArray();
        DB::transaction(function () use ($request, $snapshot, $user) {
            $user->tokens()->delete();
            DB::table('sessions')->where('user_id', $user->user_id)->delete();
            $this->audit->record($request->user(), 'delete_user', $user, null, $snapshot, ['deleted' => true]);
            $user->delete();
        });

        return $this->success(null, 'User permanently deleted');
    }
}
