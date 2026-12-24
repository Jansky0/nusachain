<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Api\LoginApiRequest;
use App\Models\User;
use App\Services\AuditLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthApiController extends Controller
{
    public function login(LoginApiRequest $request): JsonResponse
    {
        $data = $request->validated();
        $identifier = trim((string) ($data['login'] ?? $data['email'] ?? ''));

        $user = User::query()
            ->where('email', $identifier)
            ->orWhere('nip', $identifier)
            ->first();

        if (! $user || ! Hash::check($data['password'], $user->password)) {
            AuditLogger::log(
                $request,
                'auth.login_failed',
                'User',
                $user?->id,
                $user?->scopedKawasan(),
                ['identifier' => $identifier],
                $user?->id,
            );

            return response()->json([
                'message' => 'NIP/Email atau kata sandi salah.',
            ], 401);
        }

        if (! $user->is_active) {
            AuditLogger::log(
                $request,
                'auth.login_disabled_account',
                'User',
                $user->id,
                $user->scopedKawasan(),
                ['email' => $user->email],
                $user->id,
            );

            return response()->json([
                'message' => 'Akun Anda telah dinonaktifkan, hubungi administrator.',
            ], 403);
        }

        $expirationMinutes = (int) config('sanctum.expiration', 480);
        $expiresAt = $expirationMinutes > 0 ? now()->addMinutes($expirationMinutes) : null;
        $token = $user->createToken('command-center-token', ['*'], $expiresAt)->plainTextToken;

        AuditLogger::log(
            $request,
            'auth.login_success',
            'User',
            $user->id,
            $user->scopedKawasan(),
            ['role' => $user->role->value],
            $user->id,
        );

        return response()->json([
            'message' => 'Login berhasil',
            'token_type' => 'Bearer',
            'access_token' => $token,
            'expires_at' => $expiresAt?->toIso8601String(),
            'user' => $user->toApiArray(),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        return response()->json($request->user()->toApiArray());
    }

    public function logout(Request $request): JsonResponse
    {
        $user = $request->user();
        $user?->currentAccessToken()?->delete();

        AuditLogger::log(
            $request,
            'auth.logout',
            'User',
            $user?->id,
            $user?->scopedKawasan(),
        );

        return response()->json([
            'message' => 'Logout berhasil',
        ]);
    }
}
