<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Services\AuditService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class SessionAdministrationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditService $audit) {}

    public function index(): JsonResponse
    {
        $tokens = PersonalAccessToken::query()->with('tokenable:user_id,name,email')->latest()->paginate(50);

        return $this->success($tokens, 'Active API sessions retrieved');
    }

    public function destroy(Request $request, PersonalAccessToken $token): JsonResponse
    {
        $owner = $token->tokenable;
        $this->audit->record($request->user(), 'terminate_session', $token, null, $token->toArray(), null, "Session owner: {$owner?->email}");
        $token->delete();

        return $this->success(null, 'Session terminated');
    }

    public function destroyUserSessions(Request $request, User $user): JsonResponse
    {
        $count = $user->tokens()->count();
        $user->tokens()->delete();
        $this->audit->record($request->user(), 'terminate_user_sessions', $user, null, ['session_count' => $count], ['session_count' => 0]);

        return $this->success(['terminated' => $count], 'User sessions terminated');
    }

    public function auditLogs(): JsonResponse
    {
        return $this->success(
            AuditLog::query()->with('actor:user_id,name')->latest()->paginate(100),
            'System audit logs retrieved'
        );
    }
}
