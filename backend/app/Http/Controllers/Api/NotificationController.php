<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\NotificationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly NotificationService $notifications) {}

    public function index(Request $request): JsonResponse
    {
        return $this->success($this->notifications->forUser($request->user()), 'Pending notifications retrieved');
    }

    public function unread(Request $request): JsonResponse
    {
        return $this->success($this->notifications->forUser($request->user()), 'Pending notifications retrieved');
    }
}
