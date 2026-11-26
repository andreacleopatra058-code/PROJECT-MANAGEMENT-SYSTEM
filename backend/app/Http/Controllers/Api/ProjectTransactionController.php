<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\ProjectTransaction;
use App\Services\ProjectAuthorizationService;
use App\Services\ProjectTransactionService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ProjectTransactionController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ProjectAuthorizationService $authorization, private readonly ProjectTransactionService $transactions) {}

    public function index(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        $filters = $request->validate([
            'module' => ['sometimes', 'string', 'max:80'],
            'action' => ['sometimes', 'string', 'max:100'],
            'status' => ['sometimes', Rule::in(['completed', 'pending', 'approved', 'returned', 'rejected'])],
            'performed_by' => ['sometimes', 'integer', 'exists:users,user_id'],
            'subject_type' => ['sometimes', 'string', 'max:80'],
            'subject_id' => ['sometimes', 'integer', 'min:1'],
            'operation' => ['sometimes', Rule::in(['create', 'update', 'delete', 'action'])],
            'date_from' => ['sometimes', 'date'],
            'date_to' => ['sometimes', 'date', 'after_or_equal:date_from'],
            'per_page' => ['sometimes', 'integer', 'min:1', 'max:100'],
        ]);

        $transactions = $project->transactions()
            ->with(['performer:user_id,name', 'reviewer:user_id,name'])
            ->when($filters['module'] ?? null, fn ($query, $value) => $query->where('module', $value))
            ->when($filters['action'] ?? null, fn ($query, $value) => $query->where('action', $value))
            ->when($filters['status'] ?? null, fn ($query, $value) => $query->where('status', $value))
            ->when($filters['performed_by'] ?? null, fn ($query, $value) => $query->where('performed_by', $value))
            ->when($filters['subject_type'] ?? null, fn ($query, $value) => $query->where('subject_type', $value))
            ->when($filters['subject_id'] ?? null, fn ($query, $value) => $query->where('subject_id', $value))
            ->when($filters['operation'] ?? null, fn ($query, $value) => $query->where('operation', $value))
            ->when($filters['date_from'] ?? null, fn ($query, $value) => $query->whereDate('created_at', '>=', $value))
            ->when($filters['date_to'] ?? null, fn ($query, $value) => $query->whereDate('created_at', '<=', $value))
            ->latest('project_transaction_id')
            ->paginate($filters['per_page'] ?? 20)
            ->withQueryString();

        return $this->success($transactions, 'Project transactions retrieved');
    }

    public function summary(Request $request, Project $project): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        $counts = $project->transactions()
            ->selectRaw('status, COUNT(*) AS aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        return $this->success(collect(['completed', 'pending', 'approved', 'returned', 'rejected'])
            ->mapWithKeys(fn ($status) => [$status => (int) ($counts[$status] ?? 0)]), 'Project transaction summary retrieved');
    }

    public function show(Request $request, Project $project, ProjectTransaction $transaction): JsonResponse
    {
        $this->authorization->authorize($request->user(), $project, 'view', ['PR', 'PP', 'PCA', 'SA', 'AUD']);
        abort_unless($transaction->project_id === $project->project_id, 404);

        return $this->success($transaction->load(['performer:user_id,name', 'reviewer:user_id,name']), 'Project transaction retrieved');
    }

    public function approve(Request $request, Project $project, ProjectTransaction $transaction): JsonResponse
    {
        $this->authorizeReview($request, $project, $transaction);

        return $this->success($this->transactions->approve($transaction, $request->user(), $request->string('remarks')->toString()), 'Structural transaction approved and applied');
    }

    public function returnForRevision(Request $request, Project $project, ProjectTransaction $transaction): JsonResponse
    {
        $this->authorizeReview($request, $project, $transaction);

        return $this->success($this->transactions->review($transaction, $request->user(), 'returned', $request->string('remarks')->toString()), 'Structural transaction returned');
    }

    public function reject(Request $request, Project $project, ProjectTransaction $transaction): JsonResponse
    {
        $this->authorizeReview($request, $project, $transaction);

        return $this->success($this->transactions->review($transaction, $request->user(), 'rejected', $request->string('remarks')->toString()), 'Structural transaction rejected');
    }

    private function authorizeReview(Request $request, Project $project, ProjectTransaction $transaction): void
    {
        $this->authorization->authorize($request->user(), $project, 'review', ['PR']);
        abort_unless($transaction->project_id === $project->project_id, 404);
        if (! in_array($transaction->module, ['implementation_plan', 'rtm'], true) || $transaction->status !== 'pending') {
            throw ValidationException::withMessages(['transaction' => ['Only a pending structural transaction may be reviewed.']]);
        }
        if ($transaction->performed_by === $request->user()->user_id) {
            throw ValidationException::withMessages(['transaction' => ['The proposer cannot review their own transaction.']]);
        }
    }
}
