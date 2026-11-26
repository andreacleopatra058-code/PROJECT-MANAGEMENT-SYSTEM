<?php

namespace App\Http\Controllers;

use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Repositories\Contracts\UserRepositoryInterface;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class UserController extends Controller
{
    use ApiResponse;

    public function __construct(
        private readonly UserRepositoryInterface $users,
    ) {}

    public function index(): JsonResponse
    {
        return $this->success($this->users->all(), 'Users retrieved');
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['created_by'] = $request->user()->user_id;
        $data['updated_by'] = $request->user()->user_id;

        $user = $this->users->create($data);

        return $this->success($user, 'User created', 201);
    }

    public function show(int $user): JsonResponse
    {
        $model = $this->users->findById($user);

        if (! $model) {
            return $this->error('User not found.', 404);
        }

        return $this->success($model, 'User retrieved');
    }

    public function update(UpdateUserRequest $request, int $user): JsonResponse
    {
        $model = $this->users->findById($user);

        if (! $model) {
            return $this->error('User not found.', 404);
        }

        $data = $request->validated();
        $data['updated_by'] = $request->user()->user_id;

        $model = $this->users->update($model, $data);

        return $this->success($model, 'User updated');
    }

    public function destroy(int $user): JsonResponse
    {
        $model = $this->users->findById($user);

        if (! $model) {
            return $this->error('User not found.', 404);
        }

        $this->users->delete($model);

        return $this->success(null, 'User deleted');
    }
}
