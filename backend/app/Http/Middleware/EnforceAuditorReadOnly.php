<?php

namespace App\Http\Middleware;

use App\Services\ProjectAuthorizationService;
use Closure;
use Illuminate\Http\Request;

class EnforceAuditorReadOnly
{
    public function __construct(private readonly ProjectAuthorizationService $authorization) {}

    public function handle(Request $request, Closure $next)
    {
        if (! $request->isMethodSafe() && $request->user() && $this->authorization->hasRole($request->user(), 'AUD')) {
            abort(403, 'System Auditors have view-only access.');
        }

        return $next($request);
    }
}
