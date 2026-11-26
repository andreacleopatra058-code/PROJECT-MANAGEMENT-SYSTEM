<?php

namespace App\Services;

use App\Models\PlanActivity;
use App\Models\Project;
use App\Services\Pdf\ReportPdfDocument;
use Illuminate\Support\Collection;
use Symfony\Component\HttpFoundation\Response;

class ReportExportService
{
    public function activityRtmExcel(Project $project, PlanActivity $activity): Response
    {
        $rtm = $activity->rtm;
        $rows = [
            ['NSSF ACTIVITY REQUIREMENTS TRACEABILITY MATRIX'],
            ['Project', $project->name],
            ['Activity', $activity->name],
            ['RTM Status', $rtm?->status->value ?? 'draft', 'Cycle', $rtm?->current_cycle ?? 0],
            ['Generated', now()->toDateTimeString()],
            [],
            ['Reference', 'Requirement', 'Review Status', 'Execution Status', 'Planned Start', 'Planned End', 'Actual Start', 'Actual End', 'Remarks'],
        ];
        foreach ($activity->requirements()->orderBy('planned_start_date')->orderBy('reference')->get() as $requirement) {
            $rows[] = [$requirement->reference, $requirement->description, $requirement->review_status, $requirement->status, $requirement->planned_start_date?->toDateString(), $requirement->planned_end_date?->toDateString(), $requirement->actual_start_date?->toDateString(), $requirement->actual_end_date?->toDateString(), $requirement->remarks];
        }

        return $this->spreadsheet($rows, "project-{$project->project_id}-activity-{$activity->plan_activity_id}-rtm.xls", 'Activity RTM');
    }

    public function activityRtmPdf(Project $project, PlanActivity $activity): Response
    {
        $headers = ['NSSF ACTIVITY REQUIREMENTS TRACEABILITY MATRIX', "Project: {$project->name}", "Activity: {$activity->name}", 'RTM Status: '.($activity->rtm?->status->value ?? 'draft'), 'Generated: '.now()->toDateTimeString(), str_repeat('-', 92)];
        $lines = [];
        foreach ($activity->requirements()->orderBy('planned_start_date')->orderBy('reference')->get() as $requirement) {
            $lines = array_merge($lines, $this->wrappedLines("{$requirement->reference} | Review: {$requirement->review_status} | Execution: {$requirement->status}"));
            $lines = array_merge($lines, $this->wrappedLines("   {$requirement->description}"));
            $lines[] = '   Planned: '.$requirement->planned_start_date?->toDateString().' to '.$requirement->planned_end_date?->toDateString();
            $lines[] = '';
        }

        return response($this->pdf($headers, $lines ?: ['No requirements are available.']), 200, ['Content-Type' => 'application/pdf', 'Content-Disposition' => "attachment; filename=project-{$project->project_id}-activity-{$activity->plan_activity_id}-rtm.pdf"]);
    }

    public function implementationPlanExcel(Project $project): Response
    {
        $rows = [
            ['NSSF PROJECT IMPLEMENTATION PLAN'],
            ['Project', $project->name],
            ['Project Type', $project->project_type->label()],
            ['Phase', $project->phase->value, 'Status', $project->status->value, 'Progress', "{$project->overall_progress}%"],
            ['Generated', now()->toDateTimeString()],
            [],
            ['No.', 'Activity', 'Deliverable', 'Planned Start', 'Planned End', 'Responsible Person', 'Status', 'Key Deliverable', 'Actual Start', 'Actual End', 'Remarks'],
        ];

        foreach ($project->activities()->with('responsibleUser')->orderBy('planned_start_date')->orderBy('plan_activity_id')->get() as $index => $activity) {
            $rows[] = [
                $index + 1,
                $activity->name,
                $activity->deliverable,
                $activity->planned_start_date?->toDateString(),
                $activity->planned_end_date?->toDateString(),
                $activity->responsibleUser?->name ?? "User #{$activity->responsible_user_id}",
                $activity->status,
                $activity->is_key_deliverable ? 'Yes' : 'No',
                $activity->actual_start_date?->toDateString(),
                $activity->actual_end_date?->toDateString(),
                $activity->remarks,
            ];
        }

        return $this->spreadsheet($rows, "project-{$project->project_id}-implementation-plan.xls");
    }

    public function projectPdf(Project $project, string $section): Response
    {
        $headers = [
            'NSSF PROJECT MANAGEMENT SYSTEM',
            strtoupper(str_replace('_', ' ', $section)),
            "Project: {$project->name}",
            'Project Type: '.$project->project_type->label(),
            "Phase: {$project->phase->value} | Status: {$project->status->value} | Progress: {$project->overall_progress}%",
            'Generated: '.now()->toDateTimeString(),
            str_repeat('-', 92),
        ];
        $lines = [];

        if ($section === 'implementation_plan') {
            foreach ($project->activities()->with('responsibleUser')->orderBy('planned_start_date')->orderBy('plan_activity_id')->get() as $index => $activity) {
                $responsible = $activity->responsibleUser?->name ?? "User #{$activity->responsible_user_id}";
                $lines = array_merge($lines, $this->wrappedLines(($index + 1).". {$activity->name}"));
                $lines = array_merge($lines, $this->wrappedLines("   Deliverable: {$activity->deliverable}"));
                $lines = array_merge($lines, $this->wrappedLines("   Planned: {$activity->planned_start_date?->toDateString()} to {$activity->planned_end_date?->toDateString()} | Responsible: {$responsible}"));
                $lines[] = "   Status: {$activity->status} | Key deliverable: ".($activity->is_key_deliverable ? 'Yes' : 'No');
                if ($activity->actual_start_date || $activity->actual_end_date) {
                    $lines[] = '   Actual: '.($activity->actual_start_date?->toDateString() ?? 'Not started').' to '.($activity->actual_end_date?->toDateString() ?? 'Ongoing');
                }
                if ($activity->remarks) {
                    $lines = array_merge($lines, $this->wrappedLines("   Remarks: {$activity->remarks}"));
                }
                $lines[] = '';
            }
        }

        if ($section === 'rtm') {
            foreach ($project->requirements()->with('activity')->orderBy('plan_activity_id')->orderBy('planned_start_date')->get() as $requirement) {
                $activity = $requirement->activity?->name ?? 'Unassigned activity';
                $lines = array_merge($lines, $this->wrappedLines("{$requirement->reference} | {$requirement->status} | Activity: {$activity}"));
                $lines = array_merge($lines, $this->wrappedLines("   Requirement: {$requirement->description}"));
                $lines[] = '   Planned: '.($requirement->planned_start_date?->toDateString() ?? 'Not set').' to '.($requirement->planned_end_date?->toDateString() ?? 'Not set');
                $lines[] = '   Actual: '.($requirement->actual_start_date?->toDateString() ?? 'Not started').' to '.($requirement->actual_end_date?->toDateString() ?? 'Ongoing');
                if ($requirement->remarks) {
                    $lines = array_merge($lines, $this->wrappedLines("   Remarks: {$requirement->remarks}"));
                }
                $lines[] = '';
            }
        }

        if ($section === 'closure') {
            $lines[] = 'Closed: '.($project->closed_at?->toDateTimeString() ?? 'Not closed');
        }

        if ($lines === []) {
            $lines[] = 'No records are available for this report.';
        }

        return response($this->pdf($headers, $lines), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=project-{$project->project_id}-{$section}.pdf",
        ]);
    }

    public function progressReportPdf(Project $project): Response
    {
        $report = $this->progressReportBlocks($project);

        return $this->reportPdf($report['projectName'], $report['reportLabel'], $report['blocks'], "project-{$project->project_id}-progress-report.pdf");
    }

    public function progressReportExcel(Project $project): Response
    {
        $report = $this->progressReportBlocks($project);

        return $this->multiTableSpreadsheet($report['title'], $report['blocks'], "project-{$project->project_id}-progress-report.xls", 'Progress Report');
    }

    public function progressReportDocx(Project $project): Response
    {
        $report = $this->progressReportBlocks($project);

        return $this->docx($report['title'], $report['blocks'], "project-{$project->project_id}-progress-report.doc");
    }

    public function finalReportPdf(Project $project): Response
    {
        $report = $this->finalReportBlocks($project);

        return $this->reportPdf($report['projectName'], $report['reportLabel'], $report['blocks'], "project-{$project->project_id}-final-report.pdf");
    }

    public function finalReportExcel(Project $project): Response
    {
        $report = $this->finalReportBlocks($project);

        return $this->multiTableSpreadsheet($report['title'], $report['blocks'], "project-{$project->project_id}-final-report.xls", 'Final Report');
    }

    public function finalReportDocx(Project $project): Response
    {
        $report = $this->finalReportBlocks($project);

        return $this->docx($report['title'], $report['blocks'], "project-{$project->project_id}-final-report.doc");
    }

    /**
     * Blocks for the "Project Progress Report" — matches the eGA Section 24 progress report template.
     * Each block is either a key/value table (style=keyvalue), a listing table (default, first row is
     * the header), or free text when there is no data source for that section yet.
     */
    private function progressReportBlocks(Project $project): array
    {
        $activities = $project->activities()->orderBy('planned_start_date')->get();
        $completed = $activities->filter(fn ($activity) => $activity->actual_end_date !== null)->values();
        $outstanding = $activities->filter(fn ($activity) => $activity->actual_end_date === null)->values();
        $today = now()->toDateString();
        $isDelayed = $outstanding->contains(
            fn ($activity) => $activity->planned_end_date && $activity->planned_end_date->toDateString() < $today
        );
        $changes = $project->transactions()->latest()->limit(10)->get();

        $completedRows = [['Deliverable', 'Delivery Date', 'Completion Date']];
        foreach ($completed as $activity) {
            $completedRows[] = [
                $activity->deliverable ?: $activity->name,
                $activity->planned_end_date?->toDateString() ?? '—',
                $activity->actual_end_date?->toDateString() ?? '—',
            ];
        }

        $outstandingRows = [['Deliverable', 'Delivery Date', 'Completion Date']];
        foreach ($outstanding as $activity) {
            $outstandingRows[] = [
                $activity->deliverable ?: $activity->name,
                $activity->planned_end_date?->toDateString() ?? '—',
                'Pending',
            ];
        }

        $changeRows = [['Details', 'Approved', 'Rejected']];
        foreach ($changes as $transaction) {
            $changeRows[] = [
                $transaction->action,
                $transaction->status === 'approved' ? 'Yes' : '',
                $transaction->status === 'rejected' ? 'Yes' : '',
            ];
        }

        $blocks = [
            ['heading' => 'Project Summary', 'style' => 'keyvalue', 'table' => [
                ['Project Name', $project->name],
                ['Project Manager', $project->planner?->name ?? 'Unassigned'],
                ['Start Date', optional($activities->min('planned_start_date'))->toDateString() ?? '—'],
                ['End Date', optional($activities->max('planned_end_date'))->toDateString() ?? '—'],
                ['Date Prepared', $today],
                ['Status', $isDelayed ? 'Delayed' : 'On Track'],
            ]],
            ['heading' => '', 'text' => $isDelayed
                ? 'Reason For Delay: One or more activities are past their planned end date and not yet completed.'
                : 'Reason For Delay: Not applicable — the project is on track.'],
            ['heading' => 'Key Deliverables Completed This Period', 'table' => count($completedRows) > 1 ? $completedRows : null, 'text' => count($completedRows) > 1 ? null : 'No deliverables completed yet.'],
            ['heading' => 'Key Deliverables Outstanding', 'table' => count($outstandingRows) > 1 ? $outstandingRows : null, 'text' => count($outstandingRows) > 1 ? null : 'No outstanding deliverables.'],
            ['heading' => 'Key Deliverables For Next Reporting Period', 'text' => 'Not tracked by the system.'],
            ['heading' => 'Risk Management', 'text' => 'No risk register is currently tracked by the system.'],
            ['heading' => 'Issue Management', 'text' => 'No issue register is currently tracked by the system.'],
            ['heading' => 'Change Management', 'table' => count($changeRows) > 1 ? $changeRows : null, 'text' => count($changeRows) > 1 ? null : 'No structural changes recorded.'],
            ['heading' => 'Approval', 'table' => [
                ['Name', 'Job Title / Role', 'Signature', 'Date'],
                ['', '', '', ''],
            ]],
        ];

        return [
            'title' => strtoupper($project->name).' — PROJECT PROGRESS REPORT',
            'projectName' => $project->name,
            'reportLabel' => 'Project Progress Report',
            'blocks' => $blocks,
        ];
    }

    /**
     * Blocks for the "Final Project Report" — matches the eGA Section 24 final report template's
     * 11 sections. Several sections (financials, issues, lessons learned, resource management, post
     * project responsibilities) have no data source in this system yet and render as placeholder text.
     */
    private function finalReportBlocks(Project $project): array
    {
        $activities = $project->activities()->orderBy('planned_start_date')->get();
        $members = $project->members()->with('user')->get();
        $closureDocuments = $project->documents()->where('type', 'like', 'closure_%')->get();
        $closureMinute = $project->minutes()->where('action', 'project_closed')->latest('created_at')->first();
        $latestRecommendation = $project->recommendations()->latest()->first();

        $actualStart = $activities->min('actual_start_date');
        $actualEnd = $activities->max('actual_end_date');
        $durationDays = $actualStart && $actualEnd ? (int) $actualStart->diffInDays($actualEnd) : null;
        $isClosed = $project->phase?->value === 'archived';

        $deliverableRows = [['Planned Deliverable', 'Actual Status', 'Remarks']];
        foreach ($activities as $activity) {
            $deliverableRows[] = [
                $activity->deliverable ?: $activity->name,
                $activity->actual_end_date ? 'Delivered' : 'Not Delivered',
                $activity->remarks ?: '—',
            ];
        }

        $attachmentRows = [['Document', 'Status']];
        foreach ($closureDocuments as $document) {
            $attachmentRows[] = [$document->name, ucfirst($document->review_status)];
        }

        $resourceRows = [['Name', 'Role']];
        foreach ($members as $member) {
            $resourceRows[] = [$member->user?->name ?? "User #{$member->user_id}", $member->project_role];
        }

        $blocks = [
            ['heading' => '1. Introduction', 'text' => 'National Social Security Fund (NSSF) is a Government institution. This report summarises the closure of the ICT project below.'],
            ['heading' => '2. Project Details', 'style' => 'keyvalue', 'table' => [
                ['Public Institution Name', 'National Social Security Fund (NSSF)'],
                ['Project Name', $project->name],
                ['Project Type', $project->project_type->label()],
                ['Project Category', ucfirst((string) $project->category)],
                ['Implementation Mode', '—'],
            ]],
            ['heading' => '3. Reason For ICT Project Closure', 'style' => 'keyvalue', 'table' => [
                ['Type of Closure', $isClosed ? 'Normal Closure' : 'Not Yet Closed'],
            ]],
            ['heading' => '', 'text' => ($isClosed
                ? 'Normal closure — end of project as stated in the implementation timeline. '
                : '').'Reason For Project Closure: '.($closureMinute?->remarks ?? '—')],
            ['heading' => 'Attachments', 'table' => count($attachmentRows) > 1 ? $attachmentRows : null, 'text' => count($attachmentRows) > 1 ? null : 'No closure documents uploaded.'],
            ['heading' => '4. Project Deliverables', 'table' => count($deliverableRows) > 1 ? $deliverableRows : null, 'text' => count($deliverableRows) > 1 ? null : 'No deliverables recorded.'],
            ['heading' => '5. Project Timeline', 'style' => 'keyvalue', 'table' => [
                ['Actual Start Date', $actualStart?->toDateString() ?? '—'],
                ['Actual End Date', $actualEnd?->toDateString() ?? '—'],
                ['Total Duration', $durationDays !== null ? "{$durationDays} days" : '—'],
            ]],
            ['heading' => '6. Financial Details', 'table' => [
                ['Item Description', 'Budgeted Cost', 'Actual Cost', 'Comments/Remarks'],
                ['Implementation Cost', $project->budget !== null ? number_format((float) $project->budget, 2) : '—', '—', '—'],
                ['Support & Maintenance Cost', '—', '—', '—'],
                ['License Cost', '—', '—', '—'],
            ]],
            ['heading' => '7. Issues Management', 'text' => 'No issue register is currently tracked by the system.'],
            ['heading' => '8. Lessons Learned', 'text' => 'Not recorded.'],
            ['heading' => '9. Project Resource Management', 'table' => count($resourceRows) > 1 ? $resourceRows : null, 'text' => count($resourceRows) > 1 ? null : 'No team members recorded.'],
            ['heading' => '10. Post Project Responsibilities', 'text' => 'Not recorded.'],
            ['heading' => '11. Recommendations', 'text' => $latestRecommendation?->remarks ?? 'Not recorded.'],
            ['heading' => 'Approval', 'table' => [
                ['Name', 'Job Title / Role', 'Signature', 'Date'],
                ['', '', '', ''],
            ]],
        ];

        return [
            'title' => strtoupper($project->name).' — FINAL PROJECT REPORT',
            'projectName' => $project->name,
            'reportLabel' => 'Final Project Report',
            'blocks' => $blocks,
        ];
    }

    private function reportPdf(string $projectName, string $reportLabel, array $blocks, string $filename): Response
    {
        $document = new ReportPdfDocument(
            $projectName,
            $reportLabel,
            $reportLabel,
            $projectName.' · Generated '.now()->format('d M Y, H:i'),
        );

        $logoPath = resource_path('report-assets/nssf-logo.jpg');
        if (is_file($logoPath)) {
            $document->setLogo($logoPath);
        }

        foreach ($blocks as $block) {
            $document->addBlock(
                $block['heading'] ?? '',
                $block['table'] ?? null,
                $block['text'] ?? null,
                $block['style'] ?? 'listing',
            );
        }

        return response($document->render(), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename={$filename}",
        ]);
    }

    private function multiTableSpreadsheet(string $title, array $blocks, string $filename, string $sheetName = 'Report'): Response
    {
        $xml = '<?xml version="1.0"?>'
            .'<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
            .'<Styles>'
            .'<Style ss:ID="Title"><Font ss:Bold="1" ss:Size="16"/></Style>'
            .'<Style ss:ID="Heading"><Font ss:Bold="1" ss:Size="12" ss:Color="#FFFFFF"/><Interior ss:Color="#14395F" ss:Pattern="Solid"/></Style>'
            .'<Style ss:ID="Header"><Font ss:Bold="1"/><Interior ss:Color="#D9EAF7" ss:Pattern="Solid"/></Style>'
            .'<Style ss:ID="Label"><Font ss:Bold="1"/></Style>'
            .'<Style ss:ID="Cell"><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style>'
            .'</Styles><Worksheet ss:Name="'.$this->xmlValue($sheetName).'"><Table>'
            .'<Column ss:Width="220"/><Column ss:Width="260"/><Column ss:Width="180"/><Column ss:Width="220"/>';

        $xml .= '<Row><Cell ss:MergeAcross="3" ss:StyleID="Title"><Data ss:Type="String">'.$this->xmlValue($title).'</Data></Cell></Row><Row/>';

        foreach ($blocks as $block) {
            if (! empty($block['heading'])) {
                $xml .= '<Row><Cell ss:MergeAcross="3" ss:StyleID="Heading"><Data ss:Type="String">'.$this->xmlValue($block['heading']).'</Data></Cell></Row>';
            }

            $isKeyValue = ($block['style'] ?? 'listing') === 'keyvalue';

            if (! empty($block['table'])) {
                foreach ($block['table'] as $rowIndex => $row) {
                    $xml .= '<Row>';
                    foreach ($row as $cellIndex => $cell) {
                        $cellStyle = $isKeyValue
                            ? ($cellIndex === 0 ? 'Label' : 'Cell')
                            : ($rowIndex === 0 ? 'Header' : 'Cell');
                        $xml .= "<Cell ss:StyleID=\"{$cellStyle}\"><Data ss:Type=\"String\">".$this->xmlValue((string) $cell).'</Data></Cell>';
                    }
                    $xml .= '</Row>';
                }
            } elseif (! empty($block['text'])) {
                $xml .= '<Row><Cell ss:MergeAcross="3" ss:StyleID="Cell"><Data ss:Type="String">'.$this->xmlValue($block['text']).'</Data></Cell></Row>';
            }

            $xml .= '<Row/>';
        }

        $xml .= '</Table></Worksheet></Workbook>';

        return response($xml, 200, [
            'Content-Type' => 'application/vnd.ms-excel',
            'Content-Disposition' => "attachment; filename={$filename}",
        ]);
    }

    private function docx(string $title, array $blocks, string $filename): Response
    {
        $body = '<w:p><w:pPr><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="32"/></w:rPr><w:t>'.$this->xmlValue($title).'</w:t></w:r></w:p><w:p/>';

        foreach ($blocks as $block) {
            if (! empty($block['heading'])) {
                $body .= '<w:p><w:pPr><w:spacing w:before="240" w:after="120"/></w:pPr><w:r><w:rPr><w:b/><w:sz w:val="24"/></w:rPr><w:t>'.$this->xmlValue($block['heading']).'</w:t></w:r></w:p>';
            }

            $isKeyValue = ($block['style'] ?? 'listing') === 'keyvalue';

            if (! empty($block['table'])) {
                $columnCount = max(1, count($block['table'][0]));
                $columnWidth = intdiv(9000, $columnCount);
                $body .= '<w:tbl><w:tblPr><w:tblBorders>'
                    .'<w:top w:val="single" w:sz="4" w:color="000000"/>'
                    .'<w:left w:val="single" w:sz="4" w:color="000000"/>'
                    .'<w:bottom w:val="single" w:sz="4" w:color="000000"/>'
                    .'<w:right w:val="single" w:sz="4" w:color="000000"/>'
                    .'<w:insideH w:val="single" w:sz="4" w:color="000000"/>'
                    .'<w:insideV w:val="single" w:sz="4" w:color="000000"/>'
                    .'</w:tblBorders><w:tblW w:w="9000" w:type="dxa"/></w:tblPr>';

                foreach ($block['table'] as $rowIndex => $row) {
                    $body .= '<w:tr>';
                    foreach ($row as $cellIndex => $cell) {
                        $bold = $isKeyValue
                            ? ($cellIndex === 0 ? '<w:b/>' : '')
                            : ($rowIndex === 0 ? '<w:b/>' : '');
                        $shade = (! $isKeyValue && $rowIndex === 0) ? '<w:shd w:val="clear" w:fill="D9EAF7"/>' : '';
                        $body .= '<w:tc><w:tcPr><w:tcW w:w="'.$columnWidth.'" w:type="dxa"/>'.$shade.'</w:tcPr>'
                            .'<w:p><w:r><w:rPr>'.$bold.'</w:rPr><w:t xml:space="preserve">'.$this->xmlValue((string) $cell).'</w:t></w:r></w:p></w:tc>';
                    }
                    $body .= '</w:tr>';
                }
                $body .= '</w:tbl><w:p/>';
            } elseif (! empty($block['text'])) {
                $body .= '<w:p><w:r><w:t>'.$this->xmlValue($block['text']).'</w:t></w:r></w:p>';
            }
        }

        $xml = '<?xml version="1.0" encoding="UTF-8"?>'
            .'<?mso-application progid="Word.Document"?>'
            .'<w:wordDocument xmlns:w="http://schemas.microsoft.com/office/word/2003/wordml" xml:space="preserve">'
            .'<w:body>'.$body.'</w:body></w:wordDocument>';

        return response($xml, 200, [
            'Content-Type' => 'application/vnd.ms-word',
            'Content-Disposition' => "attachment; filename={$filename}",
        ]);
    }

    public function csv(Collection $records, array $columns, string $filename): Response
    {
        $handle = fopen('php://temp', 'r+');
        fputcsv($handle, array_keys($columns));
        foreach ($records as $record) {
            fputcsv($handle, array_map(fn ($path) => data_get($record, $path), array_values($columns)));
        }
        rewind($handle);
        $content = stream_get_contents($handle);
        fclose($handle);

        return response($content, 200, ['Content-Type' => 'text/csv', 'Content-Disposition' => "attachment; filename=$filename"]);
    }

    private function spreadsheet(array $rows, string $filename, string $sheetName = 'Implementation Plan'): Response
    {
        $xml = '<?xml version="1.0"?>'
            .'<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">'
            .'<Styles>'
            .'<Style ss:ID="Title"><Font ss:Bold="1" ss:Size="16"/><Interior ss:Color="#D9EAF7" ss:Pattern="Solid"/></Style>'
            .'<Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#14395F" ss:Pattern="Solid"/><Alignment ss:WrapText="1"/></Style>'
            .'<Style ss:ID="Cell"><Alignment ss:Vertical="Top" ss:WrapText="1"/></Style>'
            .'</Styles><Worksheet ss:Name="'.$this->xmlValue($sheetName).'"><Table>'
            .'<Column ss:Width="35"/><Column ss:Width="150"/><Column ss:Width="180"/><Column ss:Width="75"/><Column ss:Width="75"/><Column ss:Width="120"/><Column ss:Width="75"/><Column ss:Width="75"/><Column ss:Width="75"/><Column ss:Width="75"/><Column ss:Width="180"/>';

        foreach ($rows as $index => $row) {
            $style = $index === 0 ? 'Title' : ($index === 6 ? 'Header' : 'Cell');
            $xml .= '<Row>';
            foreach ($row as $cell) {
                $xml .= "<Cell ss:StyleID=\"{$style}\"><Data ss:Type=\"String\">".$this->xmlValue($cell).'</Data></Cell>';
            }
            $xml .= '</Row>';
        }
        $xml .= '</Table></Worksheet></Workbook>';

        return response($xml, 200, [
            'Content-Type' => 'application/vnd.ms-excel',
            'Content-Disposition' => "attachment; filename=$filename",
        ]);
    }

    private function pdf(array $headers, array $lines): string
    {
        $detailChunks = array_chunk($lines, 38);
        $pageCount = max(1, count($detailChunks));
        $objects = [
            1 => '<< /Type /Catalog /Pages 2 0 R >>',
            3 => '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
        ];
        $pageReferences = [];

        foreach ($detailChunks ?: [[]] as $pageIndex => $chunk) {
            $pageObject = 4 + ($pageIndex * 2);
            $contentObject = $pageObject + 1;
            $pageReferences[] = "{$pageObject} 0 R";
            $pageLines = array_merge($headers, $chunk);
            $stream = 'BT /F1 10 Tf 45 795 Td ';

            foreach ($pageLines as $index => $line) {
                if ($index > 0) {
                    $stream .= '0 -16 Td ';
                }
                $stream .= '('.$this->pdfValue($line).') Tj ';
            }

            $stream .= 'ET BT /F1 9 Tf 270 24 Td (Page '.($pageIndex + 1)." of {$pageCount}) Tj ET";
            $objects[$pageObject] = "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents {$contentObject} 0 R >>";
            $objects[$contentObject] = '<< /Length '.strlen($stream).">>\nstream\n{$stream}\nendstream";
        }

        $objects[2] = '<< /Type /Pages /Kids ['.implode(' ', $pageReferences)."] /Count {$pageCount} >>";
        ksort($objects);

        $pdf = "%PDF-1.4\n";
        $offsets = [0];
        foreach ($objects as $number => $object) {
            $offsets[$number] = strlen($pdf);
            $pdf .= "{$number} 0 obj\n{$object}\nendobj\n";
        }

        $xref = strlen($pdf);
        $size = max(array_keys($objects)) + 1;
        $pdf .= "xref\n0 {$size}\n0000000000 65535 f \n";
        for ($number = 1; $number < $size; $number++) {
            $pdf .= sprintf("%010d 00000 n \n", $offsets[$number]);
        }

        return $pdf."trailer << /Size {$size} /Root 1 0 R >>\nstartxref\n{$xref}\n%%EOF";
    }

    private function wrappedLines(string $value, int $width = 92): array
    {
        return explode("\n", wordwrap($value, $width, "\n", true));
    }

    private function xmlValue(mixed $value): string
    {
        return htmlspecialchars((string) $value, ENT_QUOTES | ENT_XML1, 'UTF-8');
    }

    private function pdfValue(mixed $value): string
    {
        $encoded = iconv('UTF-8', 'Windows-1252//TRANSLIT//IGNORE', (string) $value) ?: '';

        return str_replace(['\\', '(', ')', "\r", "\n"], ['\\\\', '\\(', '\\)', ' ', ' '], $encoded);
    }
}
