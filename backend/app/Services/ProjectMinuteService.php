<?php

namespace App\Services;

use App\Models\Project;
use App\Models\ProjectMinute;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ProjectMinuteService
{
    public function resolveProject(Request $request, Response $response): ?Project
    {
        $project = $request->route('project');

        if ($project instanceof Project) {
            return $project;
        }

        if ($response instanceof JsonResponse) {
            $projectId = data_get($response->getData(true), 'data.project_id');

            return $projectId ? Project::query()->find($projectId) : null;
        }

        return null;
    }

    public function status(Request $request, Project $project, array $definition): ?string
    {
        return match ($definition['subject']) {
            'implementation_plan' => $this->value($project->implementation_plan_status),
            'rtm' => $this->value($project->rtm_status),
            default => $this->modelStatus($this->routeSubject($request, $definition))
                ?? $this->value($project->phase).'/'.$this->value($project->status),
        };
    }

    public function record(Request $request, Project $project, array $definition, Response $response, ?string $previousStatus): ProjectMinute
    {
        $project->refresh();
        [$subjectType, $subjectId] = $this->subject($request, $project, $definition, $response);
        $pendingTransaction = $response instanceof JsonResponse
            && data_get($response->getData(true), 'data.status') === 'pending'
            && data_get($response->getData(true), 'data.project_transaction_id') !== null;

        return ProjectMinute::query()->create([
            'project_id' => $project->project_id,
            'performed_by' => $request->user()->user_id,
            'action' => $pendingTransaction ? $definition['action'].'_proposed' : $definition['action'],
            'action_title' => $pendingTransaction ? $definition['title'].' Proposed' : $definition['title'],
            'module' => $definition['module'],
            'remarks' => trim(preg_replace('/\s+/u', ' ', $request->string('remarks')->toString()) ?? ''),
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'previous_status' => $previousStatus,
            'new_status' => $this->status($request, $project, $definition),
            'metadata' => [
                'route' => $request->route()->getName(),
                'method' => $request->method(),
                'project_transaction_id' => $response instanceof JsonResponse
                    ? data_get($response->getData(true), 'data.project_transaction_id')
                    : null,
            ],
        ]);
    }

    private function subject(Request $request, Project $project, array $definition, Response $response): array
    {
        $subject = $definition['subject'];

        if (str_starts_with($subject, 'response:') && $response instanceof JsonResponse) {
            $key = substr($subject, strlen('response:'));

            return [$this->subjectTypeFromKey($key), data_get($response->getData(true), 'data.'.$key)];
        }

        if ($subject === 'project' || $subject === 'implementation_plan' || $subject === 'rtm') {
            return [$subject, $project->project_id];
        }

        $model = $request->route($subject);

        return [$subject, $model instanceof Model ? $model->getKey() : (is_numeric($model) ? (int) $model : null)];
    }

    private function routeSubject(Request $request, array $definition): ?Model
    {
        $subject = $definition['subject'];

        if (in_array($subject, ['project', 'implementation_plan', 'rtm'], true) || str_starts_with($subject, 'response:')) {
            return null;
        }

        $model = $request->route($subject);

        return $model instanceof Model ? $model : null;
    }

    private function modelStatus(?Model $model): ?string
    {
        if (! $model) {
            return null;
        }

        foreach (['status', 'review_status', 'decision'] as $attribute) {
            if ($model->getAttribute($attribute) !== null) {
                return $this->value($model->getAttribute($attribute));
            }
        }

        return null;
    }

    private function value(mixed $value): string
    {
        return $value instanceof \BackedEnum ? (string) $value->value : (string) $value;
    }

    private function subjectTypeFromKey(string $key): string
    {
        return match ($key) {
            'project_document_id' => 'document',
            'plan_activity_id' => 'activity',
            'project_recommendation_id' => 'recommendation',
            'project_requirement_id' => 'requirement',
            'requirement_test_id' => 'test',
            default => 'record',
        };
    }
}
