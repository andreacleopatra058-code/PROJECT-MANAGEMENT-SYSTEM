<?php

namespace App\Services;

use App\Enums\RtmStatus;
use App\Models\PlanActivity;
use App\Models\Project;
use App\Models\ProjectRequirement;
use App\Models\ProjectTransaction;
use App\Models\User;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\Response;

class ProjectTransactionService
{
    public function __construct(private readonly AuditService $audit, private readonly RequirementStructureService $requirementStructure) {}

    public function recordCompleted(Request $request, Project $project, array $definition, Response $response, ?array $previousData): ProjectTransaction
    {
        [$subjectType, $subjectId] = $this->subject($request, $project, $definition, $response);

        $transaction = ProjectTransaction::query()->create([
            'project_id' => $project->project_id,
            'performed_by' => $request->user()->user_id,
            'module' => $definition['module'],
            'action' => $definition['action'],
            'operation' => $this->operation($request, $definition),
            'status' => 'completed',
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'previous_data' => $previousData,
            'proposed_data' => $this->responseData($response),
            'remarks' => $this->remarks($request),
            'applied_at' => now(),
        ]);

        return $transaction;
    }

    public function propose(Project $project, User $actor, string $module, string $action, string $subjectType, ?int $subjectId, string $operation, ?array $previousData, ?array $proposedData, string $remarks): ProjectTransaction
    {
        $duplicate = $subjectId !== null && ProjectTransaction::query()
            ->where('project_id', $project->project_id)
            ->where('subject_type', $subjectType)
            ->where('subject_id', $subjectId)
            ->where('status', 'pending')
            ->exists();

        if ($duplicate) {
            throw ValidationException::withMessages(['transaction' => ['A pending structural transaction already exists for this record.']]);
        }

        $transaction = ProjectTransaction::query()->create([
            'project_id' => $project->project_id,
            'performed_by' => $actor->user_id,
            'module' => $module,
            'action' => $action,
            'operation' => $operation,
            'status' => 'pending',
            'subject_type' => $subjectType,
            'subject_id' => $subjectId,
            'previous_data' => $previousData,
            'proposed_data' => $proposedData,
            'remarks' => $remarks,
        ]);
        $this->audit->record($actor, 'propose_structural_transaction', $transaction, $project, null, $transaction->toArray(), $remarks);

        return $transaction;
    }

    public function approve(ProjectTransaction $transaction, User $reviewer, string $remarks): ProjectTransaction
    {
        if ($transaction->status !== 'pending') {
            throw ValidationException::withMessages(['transaction' => ['Only a pending transaction may be approved.']]);
        }

        $activityRtms = collect($this->affectedActivityIds($transaction))
            ->map(fn (int $activityId) => app(ProjectRtmService::class)->forActivity($transaction->project, $activityId));
        abort_if($activityRtms->contains(fn ($rtm) => $rtm->status === RtmStatus::UnderReview), 422, 'Structural changes cannot be applied while an affected activity RTM is under review.');
        $old = $transaction->toArray();
        $subjectId = match ($transaction->operation) {
            'create' => $this->createSubject($transaction, $reviewer, $remarks),
            'update' => $this->updateSubject($transaction, $reviewer, $remarks),
            'delete' => $this->deleteSubject($transaction),
            default => throw ValidationException::withMessages(['transaction' => ['This transaction operation cannot be applied.']]),
        };

        if ($transaction->subject_type === 'activity' && $transaction->operation === 'create') {
            $activityRtms->push(app(ProjectRtmService::class)->forActivity($transaction->project, $subjectId));
        }
        if ($transaction->operation !== 'delete') {
            $activityRtms->unique('activity_rtm_id')->each(fn ($rtm) => app(ProjectRtmService::class)->markActivityDraft($rtm->fresh(), $reviewer));
        } elseif ($transaction->subject_type === 'activity' && $transaction->operation === 'delete') {
            app(ProjectRtmService::class)->syncProjectStatus($transaction->project->fresh(), $reviewer);
        }

        $transaction->update([
            'subject_id' => $subjectId,
            'status' => 'approved',
            'reviewed_by' => $reviewer->user_id,
            'review_remarks' => $remarks,
            'reviewed_at' => now(),
            'applied_at' => now(),
        ]);

        $transaction = $transaction->fresh(['performer:user_id,name', 'reviewer:user_id,name']);
        $this->audit->record($reviewer, 'approve_structural_transaction', $transaction, $transaction->project, $old, $transaction->toArray(), $remarks);

        return $transaction;
    }

    public function review(ProjectTransaction $transaction, User $reviewer, string $decision, string $remarks): ProjectTransaction
    {
        if ($transaction->status !== 'pending') {
            throw ValidationException::withMessages(['transaction' => ['Only a pending transaction may be reviewed.']]);
        }

        $old = $transaction->toArray();
        $transaction->update([
            'status' => $decision,
            'reviewed_by' => $reviewer->user_id,
            'review_remarks' => $remarks,
            'reviewed_at' => now(),
        ]);

        $transaction = $transaction->fresh(['performer:user_id,name', 'reviewer:user_id,name']);
        $this->audit->record($reviewer, $decision.'_structural_transaction', $transaction, $transaction->project, $old, $transaction->toArray(), $remarks);

        return $transaction;
    }

    public function snapshot(Request $request, array $definition): ?array
    {
        $subject = $definition['subject'];
        if ($subject === 'project' || in_array($subject, ['implementation_plan', 'rtm'], true)) {
            $project = $request->route('project');

            return $project instanceof Project ? $project->toArray() : null;
        }
        if (str_starts_with($subject, 'response:')) {
            return null;
        }

        $model = $request->route($subject);

        return $model instanceof Model ? $model->toArray() : null;
    }

    public function isPendingResponse(Response $response): bool
    {
        return $response instanceof JsonResponse
            && data_get($response->getData(true), 'data.status') === 'pending'
            && data_get($response->getData(true), 'data.project_transaction_id') !== null;
    }

    private function createSubject(ProjectTransaction $transaction, User $reviewer, string $remarks): int
    {
        return match ($transaction->subject_type) {
            'activity' => PlanActivity::query()->create($transaction->proposed_data)->plan_activity_id,
            'requirement' => $this->createRequirement($transaction, $reviewer, $remarks),
            default => throw ValidationException::withMessages(['transaction' => ['Unsupported structural transaction subject.']]),
        };
    }

    private function updateSubject(ProjectTransaction $transaction, User $reviewer, string $remarks): int
    {
        $model = $this->findSubject($transaction);
        if ($model instanceof PlanActivity) {
            $this->requirementStructure->validateActivitySchedule($model, $transaction->proposed_data ?? []);
        }
        if ($model instanceof ProjectRequirement) {
            $this->requirementStructure->validate($transaction->project, $transaction->proposed_data ?? [], $model);
        }
        $proposedData = $transaction->proposed_data ?? [];
        if ($model instanceof ProjectRequirement) {
            $proposedData['review_status'] = 'approved';
            $proposedData['review_remarks'] = $remarks;
            $proposedData['reviewed_by'] = $reviewer->user_id;
            $proposedData['reviewed_at'] = now();
        }
        $model->update($proposedData);
        if ($model instanceof ProjectRequirement && filled($transaction->proposed_data['remarks'] ?? null)) {
            $this->requirementStructure->recordRemark($model, $transaction->proposed_data['remarks'], User::query()->findOrFail($transaction->performed_by));
        }

        return (int) $model->getKey();
    }

    private function deleteSubject(ProjectTransaction $transaction): int
    {
        $model = $this->findSubject($transaction);
        if ($model instanceof ProjectRequirement && $model->tests()->exists()) {
            throw ValidationException::withMessages(['transaction' => ['A requirement with FAT, SAT, or UAT records cannot be deleted.']]);
        }
        if ($model instanceof PlanActivity && $model->requirements()->exists()) {
            throw ValidationException::withMessages(['transaction' => ['An activity with RTM requirements cannot be deleted.']]);
        }
        $id = (int) $model->getKey();
        $model->delete();

        return $id;
    }

    private function createRequirement(ProjectTransaction $transaction, User $reviewer, string $remarks): int
    {
        $data = $this->requirementStructure->validate($transaction->project, $transaction->proposed_data ?? []);
        $data['review_status'] = 'approved';
        $data['review_remarks'] = $remarks;
        $data['reviewed_by'] = $reviewer->user_id;
        $data['reviewed_at'] = now();
        $requirement = ProjectRequirement::query()->create($data);
        if (filled($data['remarks'] ?? null)) {
            $this->requirementStructure->recordRemark($requirement, $data['remarks'], User::query()->findOrFail($transaction->performed_by));
        }

        return $requirement->project_requirement_id;
    }

    private function findSubject(ProjectTransaction $transaction): PlanActivity|ProjectRequirement
    {
        $model = match ($transaction->subject_type) {
            'activity' => PlanActivity::query()->findOrFail($transaction->subject_id),
            'requirement' => ProjectRequirement::query()->findOrFail($transaction->subject_id),
            default => throw ValidationException::withMessages(['transaction' => ['Unsupported structural transaction subject.']]),
        };
        abort_unless($model->project_id === $transaction->project_id, 404);

        return $model;
    }

    private function subject(Request $request, Project $project, array $definition, Response $response): array
    {
        $subject = $definition['subject'];
        if (str_starts_with($subject, 'response:') && $response instanceof JsonResponse) {
            $key = substr($subject, strlen('response:'));

            return [$this->subjectTypeFromKey($key), data_get($response->getData(true), 'data.'.$key)];
        }
        if (in_array($subject, ['project', 'implementation_plan', 'rtm'], true)) {
            return [$subject, $project->project_id];
        }
        $model = $request->route($subject);

        return [$subject, $model instanceof Model ? $model->getKey() : null];
    }

    private function responseData(Response $response): ?array
    {
        if (! $response instanceof JsonResponse) {
            return null;
        }

        $data = data_get($response->getData(true), 'data');

        return is_array($data) ? Arr::except($data, ['token', 'password']) : null;
    }

    private function operation(Request $request, array $definition): string
    {
        return match ($request->method()) {
            'PUT', 'PATCH' => 'update',
            'DELETE' => 'delete',
            'POST' => preg_match('/(registered|created|uploaded|recorded)$/', $definition['action']) ? 'create' : 'action',
            default => 'action',
        };
    }

    private function remarks(Request $request): string
    {
        return trim(preg_replace('/\s+/u', ' ', $request->string('remarks')->toString()) ?? '');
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

    private function affectedActivityIds(ProjectTransaction $transaction): array
    {
        if ($transaction->subject_type === 'activity') {
            return $transaction->operation === 'create' ? [] : [(int) $transaction->subject_id];
        }
        if ($transaction->subject_type !== 'requirement') {
            return [];
        }

        return collect([
            data_get($transaction->previous_data, 'plan_activity_id'),
            data_get($transaction->proposed_data, 'plan_activity_id'),
        ])->filter()->map(fn ($id) => (int) $id)->unique()->values()->all();
    }
}
