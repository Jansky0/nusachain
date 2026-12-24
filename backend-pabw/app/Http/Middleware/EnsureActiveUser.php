<?php

namespace App\Http\Middleware;

use App\Services\AuditLogger;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveUser
{
    /**
     * Prevent disabled accounts from using previously issued tokens.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user !== null && ! $user->is_active) {
            $user->currentAccessToken()?->delete();

            AuditLogger::log(
                $request,
                'auth.blocked_inactive_token',
                'User',
                $user->id,
                $user->scopedKawasan(),
                ['email' => $user->email],
                $user->id,
            );

            abort(403, 'Akun Anda telah dinonaktifkan, silakan hubungi administrator.');
        }

        return $next($request);
    }
}
