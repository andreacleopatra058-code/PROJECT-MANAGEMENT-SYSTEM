<?php

namespace App\Http\Middleware;

use App\Services\ProjectAuthorizationService;
use Closure;
use Illuminate\Http\Request;

class RequireProjectAdmin
{
    public function __construct(private readonly ProjectAuthorizationService $authorization) {}

    public function handle(Request $request, Closure $next)
    {
        abort_unless($request->user() && $this->authorization->hasRole($request->user(), 'SA'), 403, 'Project Admin role required.');

        return $next($request);
    }
}
