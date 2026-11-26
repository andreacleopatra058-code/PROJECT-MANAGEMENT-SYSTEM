<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SystemSetting;
use App\Services\AuditService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class SystemSettingController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly AuditService $audit) {}

    public function index(): JsonResponse
    {
        return $this->success(SystemSetting::query()->orderBy('key')->get(), 'System settings retrieved');
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate(['key' => ['required', 'string', 'max:100'], 'value' => ['nullable'], 'type' => ['required', Rule::in(['string', 'integer', 'boolean', 'json'])], 'description' => ['nullable', 'string']]);
        $setting = SystemSetting::query()->where('key', $data['key'])->first();
        $old = $setting?->toArray();
        $setting = SystemSetting::query()->updateOrCreate(['key' => $data['key']], $data + ['updated_by' => $request->user()->user_id]);
        $this->audit->record($request->user(), $old ? 'update_setting' : 'create_setting', $setting, null, $old, $setting->toArray());

        return $this->success($setting, 'System setting saved', $old ? 200 : 201);
    }
}
