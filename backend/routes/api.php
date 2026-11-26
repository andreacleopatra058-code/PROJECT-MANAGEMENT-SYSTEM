<?php

use App\Http\Controllers\Api\ActivityProgressController;
use App\Http\Controllers\Api\AnnualPlanController;
use App\Http\Controllers\Api\AuditorController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ExecutionStatusController;
use App\Http\Controllers\Api\ImplementationPlanController;
use App\Http\Controllers\Api\ImplementationPlanReviewController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\ProjectClosureController;
use App\Http\Controllers\Api\ProjectDocumentController;
use App\Http\Controllers\Api\ProjectMinuteController;
use App\Http\Controllers\Api\ProjectQueryController;
use App\Http\Controllers\Api\ProjectRecommendationController;
use App\Http\Controllers\Api\ProjectRegistrationController;
use App\Http\Controllers\Api\ProjectRequirementController;
use App\Http\Controllers\Api\ProjectRtmController;
use App\Http\Controllers\Api\ProjectTeamController;
use App\Http\Controllers\Api\ProjectTransactionController;
use App\Http\Controllers\Api\ProjectTransitionController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\RequirementProgressController;
use App\Http\Controllers\Api\RequirementTestController;
use App\Http\Controllers\Api\RolePermissionController;
use App\Http\Controllers\Api\SessionAdministrationController;
use App\Http\Controllers\Api\SystemSettingController;
use App\Http\Controllers\Api\UserAdministrationController;
use App\Http\Controllers\Api\UserManagementController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function () {
    Route::post('login', [AuthController::class, 'login']);
});

Route::middleware('auth:sanctum')->group(function () {
    Route::get('auth/me', [AuthController::class, 'me']);
    Route::post('auth/logout', [AuthController::class, 'logout']);

    Route::middleware('project_admin')->group(function () {
        Route::get('roles', [UserManagementController::class, 'indexRoles']);
        Route::get('users', [UserManagementController::class, 'index']);
        Route::get('users/{userId}', [UserManagementController::class, 'show']);
        Route::post('users', [UserManagementController::class, 'store']);
        Route::post('users/{userId}/roles/assign', [UserManagementController::class, 'assignRole']);
        Route::post('users/{userId}/roles/revoke', [UserManagementController::class, 'revokeRole']);
        Route::put('users/{user}', [UserAdministrationController::class, 'update']);
        Route::post('users/{user}/deactivate', [UserAdministrationController::class, 'deactivate']);
        Route::post('users/{user}/reactivate', [UserAdministrationController::class, 'reactivate']);
        Route::delete('users/{user}', [UserAdministrationController::class, 'destroy']);
        Route::get('admin/roles', [RolePermissionController::class, 'index']);
        Route::post('admin/roles', [RolePermissionController::class, 'store']);
        Route::put('admin/roles/{role}', [RolePermissionController::class, 'update']);
        Route::delete('admin/roles/{role}', [RolePermissionController::class, 'destroy']);
        Route::get('admin/permissions', [RolePermissionController::class, 'permissions']);
        Route::get('admin/sessions', [SessionAdministrationController::class, 'index']);
        Route::delete('admin/sessions/{token}', [SessionAdministrationController::class, 'destroy']);
        Route::delete('admin/users/{user}/sessions', [SessionAdministrationController::class, 'destroyUserSessions']);
        Route::get('admin/audit-logs', [SessionAdministrationController::class, 'auditLogs']);
        Route::get('admin/settings', [SystemSettingController::class, 'index']);
        Route::post('admin/settings', [SystemSettingController::class, 'store']);
        Route::post('admin/annual-plan', [AnnualPlanController::class, 'store']);
        Route::post('admin/activity-catalogue', [AnnualPlanController::class, 'storeActivity']);
    });

    Route::get('projects/annual-plan', [AnnualPlanController::class, 'index']);
    Route::get('projects/categories/{category}/activities', [AnnualPlanController::class, 'activities']);

    Route::get('notifications', [NotificationController::class, 'index']);
    Route::get('notifications/unread', [NotificationController::class, 'unread']);

    Route::get('projects', [ProjectQueryController::class, 'index']);
    Route::post('projects/register', [ProjectRegistrationController::class, 'store'])->name('projects.register')->middleware('project_minutes');
    Route::get('projects/{project}', [ProjectQueryController::class, 'show']);
    Route::put('projects/{project}/details', [ProjectRegistrationController::class, 'update'])->name('projects.details.update')->middleware('project_minutes');
    Route::delete('projects/{project}', [ProjectRegistrationController::class, 'destroy'])->name('projects.destroy');
    Route::post('projects/{project}/submit', [ProjectRegistrationController::class, 'submit'])->name('projects.submit')->middleware('project_minutes');
    Route::get('projects/{project}/validation/initial-docs', [ProjectRegistrationController::class, 'validateInitialDocuments']);

    Route::put('projects/{project}/assign-planner', [ProjectTeamController::class, 'assignPlanner'])->name('projects.planner.assign')->middleware('project_minutes');
    Route::post('projects/{project}/team-members', [ProjectTeamController::class, 'store'])->name('projects.members.store')->middleware('project_minutes');
    Route::delete('projects/{project}/team-members/{member}', [ProjectTeamController::class, 'destroy'])->name('projects.members.destroy')->middleware('project_minutes');

    Route::post('projects/{project}/documents', [ProjectDocumentController::class, 'store'])->name('projects.documents.store')->middleware('project_minutes');
    Route::post('projects/{project}/documents/initial', [ProjectDocumentController::class, 'store'])->name('projects.documents.initial.store')->middleware('project_minutes');
    Route::get('projects/{project}/documents', [ProjectDocumentController::class, 'index']);
    Route::get('projects/{project}/documents/{document}/versions', [ProjectDocumentController::class, 'versions']);
    Route::get('projects/{project}/documents/{document}/download', [ProjectDocumentController::class, 'download']);
    Route::delete('projects/{project}/documents/{document}', [ProjectDocumentController::class, 'destroy'])->name('projects.documents.destroy')->middleware('project_minutes');
    Route::post('projects/{project}/execution/documents/{document}/review', [ProjectDocumentController::class, 'reviewExecution'])->name('projects.documents.execution.review')->middleware('project_minutes');

    Route::get('projects/{project}/implementation-plan', [ImplementationPlanController::class, 'index']);
    Route::post('projects/{project}/implementation-plan/activities', [ImplementationPlanController::class, 'store'])->name('projects.plan.activities.store')->middleware('project_minutes');
    Route::put('projects/{project}/implementation-plan/activities/{activity}', [ImplementationPlanController::class, 'update'])->name('projects.plan.activities.update')->middleware('project_minutes');
    Route::delete('projects/{project}/implementation-plan/activities/{activity}', [ImplementationPlanController::class, 'destroy'])->name('projects.plan.activities.destroy')->middleware('project_minutes');
    Route::post('projects/{project}/implementation-plan/submit', [ImplementationPlanReviewController::class, 'submit'])->name('projects.plan.submit')->middleware('project_minutes');
    Route::post('projects/{project}/implementation-plan/approve', [ImplementationPlanReviewController::class, 'approve'])->name('projects.plan.approve')->middleware('project_minutes');
    Route::post('projects/{project}/implementation-plan/return', [ImplementationPlanReviewController::class, 'returnForRevision'])->name('projects.plan.return')->middleware('project_minutes');

    Route::post('projects/{project}/recommendation', [ProjectRecommendationController::class, 'store'])->name('projects.recommendation.store')->middleware('project_minutes');
    Route::post('projects/{project}/recommendation/approve', [ProjectRecommendationController::class, 'approve'])->name('projects.recommendation.approve')->middleware('project_minutes');
    Route::post('projects/{project}/recommendation/reject', [ProjectRecommendationController::class, 'reject'])->name('projects.recommendation.reject')->middleware('project_minutes');
    Route::get('projects/{project}/gates/execution', [ProjectTransitionController::class, 'validateExecutionGate']);
    Route::post('projects/{project}/transition/execution', [ProjectTransitionController::class, 'transitionToExecution'])->name('projects.execution.transition')->middleware('project_minutes');

    Route::post('projects/{project}/rtm/requirements', [ProjectRequirementController::class, 'store'])->name('projects.rtm.requirements.store')->middleware('project_minutes');
    Route::get('projects/{project}/rtm', [ProjectRtmController::class, 'index']);
    Route::post('projects/{project}/rtm/submit', [ProjectRtmController::class, 'submit'])->name('projects.rtm.submit')->middleware('project_minutes');
    Route::post('projects/{project}/rtm/approve', [ProjectRtmController::class, 'approve'])->name('projects.rtm.approve')->middleware('project_minutes');
    Route::post('projects/{project}/rtm/return', [ProjectRtmController::class, 'returnForRevision'])->name('projects.rtm.return')->middleware('project_minutes');
    Route::post('projects/{project}/implementation-plan/activities/{activity}/rtm/submit', [ProjectRtmController::class, 'submitActivity'])->name('projects.activities.rtm.submit')->middleware('project_minutes');
    Route::post('projects/{project}/implementation-plan/activities/{activity}/rtm/approve', [ProjectRtmController::class, 'approveActivity'])->name('projects.activities.rtm.approve')->middleware('project_minutes');
    Route::post('projects/{project}/implementation-plan/activities/{activity}/rtm/return', [ProjectRtmController::class, 'returnActivity'])->name('projects.activities.rtm.return')->middleware('project_minutes');
    Route::put('projects/{project}/rtm/requirements/{requirement}', [ProjectRequirementController::class, 'update'])->name('projects.rtm.requirements.update')->middleware('project_minutes');
    Route::delete('projects/{project}/rtm/requirements/{requirement}', [ProjectRequirementController::class, 'destroy'])->name('projects.rtm.requirements.destroy')->middleware('project_minutes');
    Route::post('projects/{project}/rtm/requirements/{requirement}/review', [ProjectRequirementController::class, 'review'])->name('projects.rtm.requirements.review')->middleware('project_minutes');
    Route::put('projects/{project}/rtm/requirements/{requirement}/progress', [RequirementProgressController::class, 'update'])->name('projects.rtm.requirements.progress')->middleware('project_minutes');
    Route::get('projects/{project}/rtm/requirements/{requirement}/remarks', [RequirementProgressController::class, 'remarks']);
    Route::put('projects/{project}/execution/activities/{activity}/progress', [ActivityProgressController::class, 'update'])->name('projects.execution.activity.progress')->middleware('project_minutes');
    Route::post('projects/{project}/rtm/requirements/{requirement}/tests', [RequirementTestController::class, 'store'])->name('projects.rtm.tests.store')->middleware('project_minutes');
    Route::get('projects/{project}/rtm/requirements/{requirement}/tests', [RequirementTestController::class, 'index']);
    Route::get('projects/{project}/rtm/requirements/{requirement}/tests/{test}/evidence', [RequirementTestController::class, 'downloadEvidence']);
    Route::post('projects/{project}/rtm/requirements/{requirement}/tests/uat/{test}/finalize', [RequirementTestController::class, 'finalizeUat'])->name('projects.rtm.tests.uat.finalize')->middleware('project_minutes');
    Route::get('projects/{project}/execution/status', [ExecutionStatusController::class, 'show']);
    Route::get('projects/{project}/execution/activities/{activity}/remarks', [ActivityProgressController::class, 'remarks']);

    Route::post('projects/{project}/closure/documents', [ProjectDocumentController::class, 'store'])->name('projects.documents.closure.store')->middleware('project_minutes');
    Route::post('projects/{project}/closure/documents/{document}/review', [ProjectDocumentController::class, 'review'])->name('projects.documents.closure.review')->middleware('project_minutes');
    Route::get('projects/{project}/closure/validation', [ProjectClosureController::class, 'validateGate']);
    Route::get('projects/{project}/closure/validation/activities', [ProjectClosureController::class, 'validateActivities']);
    Route::get('projects/{project}/closure/validation/rtm', [ProjectClosureController::class, 'validateRtm']);
    Route::get('projects/{project}/closure/validation/uat', [ProjectClosureController::class, 'validateUat']);
    Route::get('projects/{project}/closure/validation/documents', [ProjectClosureController::class, 'validateDocuments']);
    Route::post('projects/{project}/closure/approve', [ProjectClosureController::class, 'close'])->name('projects.closure.approve')->middleware('project_minutes');

    Route::get('projects/{project}/minutes', [ProjectMinuteController::class, 'index']);
    Route::get('projects/{project}/minutes/{minute}', [ProjectMinuteController::class, 'show']);
    Route::get('projects/{project}/transactions', [ProjectTransactionController::class, 'index']);
    Route::get('projects/{project}/transactions/summary', [ProjectTransactionController::class, 'summary']);
    Route::get('projects/{project}/transactions/{transaction}', [ProjectTransactionController::class, 'show']);
    Route::post('projects/{project}/transactions/{transaction}/approve', [ProjectTransactionController::class, 'approve'])->name('projects.transactions.approve')->middleware('project_minutes');
    Route::post('projects/{project}/transactions/{transaction}/return', [ProjectTransactionController::class, 'returnForRevision'])->name('projects.transactions.return')->middleware('project_minutes');
    Route::post('projects/{project}/transactions/{transaction}/reject', [ProjectTransactionController::class, 'reject'])->name('projects.transactions.reject')->middleware('project_minutes');

    Route::get('projects/{project}/approvals/history', [ProjectQueryController::class, 'approvals']);
    Route::get('projects/{project}/audit-trail', [ProjectQueryController::class, 'auditTrail']);

    Route::get('reports/projects/{project}/progress', [ReportController::class, 'progress']);
    Route::get('reports/projects/{project}/implementation-plan/excel', [ReportController::class, 'implementationExcel']);
    Route::get('reports/projects/{project}/implementation-plan/pdf', [ReportController::class, 'implementationPdf']);
    Route::get('reports/projects/{project}/rtm/pdf', [ReportController::class, 'rtmPdf']);
    Route::get('reports/projects/{project}/activities/{activity}/rtm/excel', [ReportController::class, 'activityRtmExcel']);
    Route::get('reports/projects/{project}/activities/{activity}/rtm/pdf', [ReportController::class, 'activityRtmPdf']);
    Route::get('reports/projects/{project}/closure/pdf', [ReportController::class, 'closurePdf']);
    Route::get('reports/projects/{project}/progress-report/pdf', [ReportController::class, 'progressReportPdf']);
    Route::get('reports/projects/{project}/progress-report/excel', [ReportController::class, 'progressReportExcel']);
    Route::get('reports/projects/{project}/progress-report/docx', [ReportController::class, 'progressReportDocx']);
    Route::get('reports/projects/{project}/final-report/pdf', [ReportController::class, 'finalReportPdf']);
    Route::get('reports/projects/{project}/final-report/excel', [ReportController::class, 'finalReportExcel']);
    Route::get('reports/projects/{project}/final-report/docx', [ReportController::class, 'finalReportDocx']);
    Route::get('reports/aggregate', [ReportController::class, 'aggregate']);
    Route::get('reports/audit/export', [ReportController::class, 'auditCsv']);
    Route::get('projects/{project}/implementation-plan/download/excel', [ReportController::class, 'implementationExcel']);
    Route::get('projects/{project}/implementation-plan/download/pdf', [ReportController::class, 'implementationPdf']);
    Route::post('system/generate/plan/{project}', [ReportController::class, 'generatePlan']);

    Route::prefix('audit')->group(function () {
        Route::get('projects', [AuditorController::class, 'projects']);
        Route::get('projects/{project}', [AuditorController::class, 'project']);
        Route::get('projects/{project}/implementation-plan', [AuditorController::class, 'implementationPlan']);
        Route::get('projects/{project}/rtm', [AuditorController::class, 'rtm']);
        Route::get('projects/{project}/execution', [AuditorController::class, 'execution']);
        Route::get('projects/{project}/closure', [AuditorController::class, 'closure']);
        Route::get('logs', [AuditorController::class, 'auditLogs']);
    });
});
