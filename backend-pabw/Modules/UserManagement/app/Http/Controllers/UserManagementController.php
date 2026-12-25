<?php

namespace Modules\UserManagement\Http\Controllers;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Modules\UserManagement\Http\Requests\StoreUserRequest;
use Modules\UserManagement\Http\Requests\UpdateUserRequest;

class UserManagementController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $search = $request->string('search')->trim()->toString();
        $role = UserRole::tryFrom($request->string('role')->toString());
        $wilayahKerja = $request->string('wilayah_kerja')->trim()->toString();

        $users = User::query()
            ->when($search !== '', function (Builder $query) use ($search) {
                $query->where(function (Builder $query) use ($search) {
                    $query->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('nip', 'like', "%{$search}%")
                        ->orWhere('instansi', 'like', "%{$search}%")
                        ->orWhere('wilayah_kerja', 'like', "%{$search}%");
                });
            })
            ->when($role, fn (Builder $query) => $query->where('role', $role))
            ->when($wilayahKerja !== '', fn (Builder $query) => $query->where('wilayah_kerja', $wilayahKerja))
            ->orderBy('name')
            ->get();

        return response()->json($users->map(fn (User $user) => [
            ...$user->toApiArray(),
            'created_at' => $user->created_at,
            'updated_at' => $user->updated_at,
        ]));
    }

    public function show(int|string $id): JsonResponse
    {
        $user = $this->findUser($id);

        return response()->json([
            ...$user->toApiArray(),
            'created_at' => $user->created_at,
            'updated_at' => $user->updated_at,
        ]);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $data = $request->validated();
        $data['password'] = Hash::make($data['password']);
        $data['wilayah_kerja'] = $data['wilayah_kerja'] ?? 'Nasional (Pusat)';
        $data['is_active'] = $data['is_active'] ?? true;

        $user = User::create($data);

        AuditLogger::log($request, 'user.created', 'User', $user->id, $user->scopedKawasan(), [
            'role' => $user->role->value,
            'wilayah_kerja' => $user->wilayah_kerja,
        ]);

        return response()->json($user->toApiArray(), 201);
    }

    public function update(UpdateUserRequest $request, int|string $id): JsonResponse
    {
        $user = $this->findUser($id);
        $wasActive = (bool) $user->is_active;
        $attributes = $request->validated();

        if (blank($attributes['password'] ?? null)) {
            unset($attributes['password']);
        } else {
            $attributes['password'] = Hash::make($attributes['password']);
        }

        $user->update($attributes);
        $fresh = $user->fresh();

        $revokedTokens = 0;
        if ($wasActive && ! $fresh->is_active) {
            $revokedTokens = $fresh->tokens()->delete();
        }

        AuditLogger::log($request, 'user.updated', 'User', $fresh->id, $fresh->scopedKawasan(), [
            'is_active' => $fresh->is_active,
            'role' => $fresh->role->value,
            'revoked_tokens' => $revokedTokens,
        ]);

        return response()->json($fresh->toApiArray());
    }

    public function destroy(Request $request, int|string $id): JsonResponse
    {
        $targetUser = $this->findUser($id);

        if ($targetUser->is($request->user())) {
            return response()->json([
                'message' => 'Anda tidak dapat menghapus akun Anda sendiri.',
            ], 422);
        }

        $targetUser->tokens()->delete();
        $targetId = $targetUser->id;
        $targetKawasan = $targetUser->scopedKawasan();
        $targetUser->delete();

        AuditLogger::log($request, 'user.deleted', 'User', $targetId, $targetKawasan);

        return response()->json([
            'message' => 'Akun petugas berhasil dihapus.',
        ]);
    }

    private function findUser(int|string $id): User
    {
        $user = User::find($id);

        if (! $user) {
            abort(404, 'Akun petugas tidak ditemukan.');
        }

        return $user;
    }
}
