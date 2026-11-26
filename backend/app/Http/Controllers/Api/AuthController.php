<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Repositories\Contracts\RoleRepositoryInterface;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Services\AuditService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly UserRepositoryInterface $users,
        private readonly RoleRepositoryInterface $roles,
        private readonly AuditService $audit,
    ) {}

    public function login(LoginRequest $request): JsonResponse
    {
        $user = $this->users->findByEmail($request->string('email')->toString());

        if (! $user || ! Hash::check($request->string('password')->toString(), $user->password)) {
            return $this->error('Invalid email or password.', 401);
        }

        if ($user->status !== '1') {
            return $this->error('Account is inactive.', 403);
        }

        $user->load('roles');
        $token = $user->createToken('auth_token')->plainTextToken;
        $this->audit->record($user, 'login', $user, null, null, ['token_name' => 'auth_token']);

        return $this->success([
            'user' => $user,
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Login successful');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user()->load('roles');

        return $this->success($user, 'Authenticated user retrieved');
    }

    public function logout(Request $request): JsonResponse
    {
        $this->audit->record($request->user(), 'logout', $request->user(), null, ['token_id' => $request->user()->currentAccessToken()?->getKey()], null);
        $request->user()->currentAccessToken()->delete();

        return $this->success(null, 'Logged out successfully');
    }
}
