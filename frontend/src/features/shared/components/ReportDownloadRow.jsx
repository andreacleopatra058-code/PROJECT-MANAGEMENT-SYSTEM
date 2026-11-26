import { useState } from 'react';
import { Eye, Download, FileText, FileSpreadsheet, File } from 'lucide-react';
import {
  downloadProjectReport,
  getProjectReportFileName,
  getProjectReportPath,
} from '../api/reportsApi';
import { notifyError } from '../../../lib/alerts';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';

const FORMATS = [
  { format: 'pdf', label: 'PDF', icon: FileText, mode: 'view' },
  { format: 'excel', label: 'Excel', icon: FileSpreadsheet, mode: 'download' },
  { format: 'docx', label: 'Word', icon: File, mode: 'download' },
];

/** @param {{ label: string; projectId: string | number; projectName?: string; reportType: 'progress' | 'final' }} props */
export function ReportDownloadRow({ label, projectId, projectName, reportType }) {
  const [busyFormat, setBusyFormat] = useState(null);

  const handleView = async (format) => {
    setBusyFormat(format);
    try {
      const path = getProjectReportPath(projectId, reportType, format);
      requestAuthenticatedDocumentView({
        url: path,
        fileName: getProjectReportFileName(projectId, reportType, format, projectName),
        title: `${label} (${projectName ?? 'Project'})`,
      });
    } catch (error) {
      notifyError(error.message || `Failed To Open ${label}.`);
    } finally {
      setBusyFormat(null);
    }
  };

  const handleDownload = async (format) => {
    setBusyFormat(format);
    try {
      await downloadProjectReport(projectId, reportType, format, projectName);
    } catch (error) {
      notifyError(error.message || `Failed To Download ${label}.`);
    } finally {
      setBusyFormat(null);
    }
  };

  const handleAction = (item) => (item.mode === 'view' ? handleView(item.format) : handleDownload(item.format));

  return (
    <div className="rounded-lg border border-line bg-paper px-4 py-3">
      <span className="text-sm font-medium text-ink">{label}</span>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {FORMATS.map((item) => {
          const Icon = item.icon;
          const busy = busyFormat === item.format;
          return (
            <button
              key={item.format}
              type="button"
              disabled={busy}
              onClick={() => handleAction(item)}
              className="flex flex-col items-center gap-1.5 rounded-md border border-line bg-white px-3 py-2.5 text-xs font-medium text-ink transition-colors hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Icon className="h-5 w-5 text-ink-muted" strokeWidth={1.75} />
              <span>{item.label}</span>
              <span className="flex items-center gap-1 text-[11px] text-ink-muted">
                {item.mode === 'view' ? (
                  <>
                    <Eye className="h-3 w-3" /> View
                  </>
                ) : (
                  <>
                    <Download className="h-3 w-3" /> Download
                  </>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ReportDownloadRow;
