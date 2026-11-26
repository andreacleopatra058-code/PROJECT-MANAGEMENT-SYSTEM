<?php

namespace App\Repositories;

use App\Models\User;
use App\Repositories\Contracts\UserRepositoryInterface;
use Illuminate\Support\Collection;

class UserRepository implements UserRepositoryInterface
{
    public function all(): Collection
    {
        return User::query()->with('roles')->orderBy('user_id')->get();
    }

    public function findById(int $userId): ?User
    {
        return User::query()->with('roles')->find($userId);
    }

    public function findByEmail(string $email): ?User
    {
        return User::query()->where('email', $email)->first();
    }

    public function create(array $data): User
    {
        $actorId = $data['created_by'] ?? 0;

        $user = User::query()->create([
            'name' => $data['name'],
            'email' => $data['email'],
            'status' => $data['status'] ?? '1',
            'password' => $data['password'],
            'created_by' => $actorId,
            'updated_by' => $data['updated_by'] ?? $actorId,
        ]);

        if ($actorId === 0) {
            $user->forceFill([
                'created_by' => $user->user_id,
                'updated_by' => $user->user_id,
            ])->save();
        }

        return $user->load('roles');
    }

    public function update(User $user, array $data): User
    {
        $user->fill($data)->save();

        return $user->fresh('roles');
    }

    public function delete(User $user): bool
    {
        return (bool) $user->delete();
    }
}
