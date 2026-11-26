<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AnnualPlanProject;
use App\Models\ProjectActivityCatalogue;
use App\Services\AuditService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AnnualPlanController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditService $audit) {}

    public function index(): JsonResponse
    {
        return $this->success(AnnualPlanProject::query()->latest('financial_year')->get(), 'DICT Annual Plan projects retrieved');
    }

    public function activities(string $category): JsonResponse
    {
        abort_unless(in_array($category, ['System', 'Infrastructure', 'Security'], true), 422);

        return $this->success(ProjectActivityCatalogue::query()->where('category', $category)->where('active', true)->orderBy('name')->get(), 'Category activities retrieved');
    }

    public function store(Request $request): JsonResponse
    {
        $unexpectedFields = array_diff(array_keys($request->all()), ['reference', 'financial_year', 'title']);

        if ($unexpectedFields !== []) {
            throw ValidationException::withMessages([
                'fields' => ['Only the reference, financial_year, and title fields are allowed.'],
            ]);
        }

        $data = $request->validate([
            'reference' => [
                'required',
                'string',
                'max:100',
                Rule::unique('annual_plan_projects', 'reference')
                    ->where(fn ($query) => $query->where('financial_year', $request->input('financial_year'))),
            ],
            'financial_year' => [
                'required',
                'string',
                'regex:/^\d{4}\/\d{4}$/',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! is_string($value) || ! preg_match('/^(\d{4})\/(\d{4})$/', $value, $matches)) {
                        return;
                    }

                    if ((int) $matches[2] !== (int) $matches[1] + 1) {
                        $fail('The financial year must contain consecutive years, for example 2025/2026.');
                    }
                },
            ],
            'title' => ['required', 'string', 'max:255'],
        ], [
            'reference.required' => 'The annual plan reference is required.',
            'reference.unique' => 'An annual plan with this reference and financial year already exists.',
            'financial_year.required' => 'The financial year is required and must be sent as a quoted string, for example "2025/2026".',
            'financial_year.regex' => 'The financial year must use the YYYY/YYYY format, for example 2025/2026.',
            'title.required' => 'The annual plan title is required.',
        ]);
        $item = AnnualPlanProject::query()->create($data);
        $this->audit->record($request->user(), 'create_annual_plan_project', $item, null, null, $item->toArray());

        return $this->success($item, 'Annual Plan project created', 201);
    }

    public function storeActivity(Request $request): JsonResponse
    {
        $data = $request->validate(['category' => ['required', Rule::in(['System', 'Infrastructure', 'Security'])], 'name' => ['required', 'string', 'max:255'], 'active' => ['sometimes', 'boolean']]);
        $item = ProjectActivityCatalogue::query()->create($data);
        $this->audit->record($request->user(), 'create_activity_catalogue', $item, null, null, $item->toArray());

        return $this->success($item, 'Activity catalogue item created', 201);
    }
}
