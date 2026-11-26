<?php

namespace App\Http\Middleware;

use App\Models\Project;
use App\Rules\RemarkWordLimit;
use App\Services\ProjectMinuteService;
use App\Services\ProjectTransactionService;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\Response;

class RecordProjectMinute
{
    public function __construct(private readonly ProjectMinuteService $minutes, private readonly ProjectTransactionService $transactions) {}

    public function handle(Request $request, Closure $next): Response
    {
        $routeProject = $request->route('project');
        if ($routeProject instanceof Project && $routeProject->isArchived()) {
            abort(403, 'Archived projects are immutable.');
        }

        $actions = config('project_minutes.actions', []);
        $definition = $actions[$request->route()->getName()] ?? null;
        abort_unless(is_array($definition), 500, 'Project-minute action is not configured.');

        if (($definition['draft_optional'] ?? false) && ! $request->filled('remarks')) {
            return $next($request);
        }

        Validator::make($request->all(), [
            'remarks' => ['bail', 'required', 'string', new RemarkWordLimit],
        ])->validate();

        return DB::transaction(function () use ($request, $next, $definition): Response {
            $initialProject = $request->route('project');
            $previousData = $this->transactions->snapshot($request, $definition);
            $previousStatus = $initialProject instanceof Project
                ? $this->minutes->status($request, $initialProject, $definition)
                : null;
            $response = $next($request);

            if ($response->isSuccessful()) {
                $project = $this->minutes->resolveProject($request, $response);
                abort_unless($project, 500, 'The project minute could not be associated with a project.');
                if (! $this->transactions->isPendingResponse($response)) {
                    $this->transactions->recordCompleted($request, $project, $definition, $response, $previousData);
                }
                $this->minutes->record($request, $project, $definition, $response, $previousStatus);
            }

            return $response;
        });
    }
}
