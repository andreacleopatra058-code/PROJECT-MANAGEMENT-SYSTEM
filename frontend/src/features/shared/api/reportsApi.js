import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import downloadAuthenticatedFile from '../../../lib/downloadAuthenticatedFile';

const REPORT_PATHS = {
  progress: {
    pdf: API_ENDPOINTS.REPORTS.PROGRESS_REPORT_PDF,
    excel: API_ENDPOINTS.REPORTS.PROGRESS_REPORT_EXCEL,
    docx: API_ENDPOINTS.REPORTS.PROGRESS_REPORT_DOCX,
  },
  final: {
    pdf: API_ENDPOINTS.REPORTS.FINAL_REPORT_PDF,
    excel: API_ENDPOINTS.REPORTS.FINAL_REPORT_EXCEL,
    docx: API_ENDPOINTS.REPORTS.FINAL_REPORT_DOCX,
  },
};

const FILE_EXTENSIONS = {
  pdf: 'pdf',
  excel: 'xls',
  docx: 'doc',
};

function slugify(projectName) {
  return (
    String(projectName).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '') ||
    'project'
  );
}

/**
 * @param {string | number} projectId
 * @param {'progress' | 'final'} reportType
 * @param {'pdf' | 'excel' | 'docx'} format
 */
export function getProjectReportPath(projectId, reportType, format) {
  const path = REPORT_PATHS[reportType]?.[format];
  if (!path) {
    throw new Error('Unsupported report type or format.');
  }
  return path(projectId);
}

/**
 * @param {string | number} projectId
 * @param {'progress' | 'final'} reportType
 * @param {string} [projectName]
 */
export function getProjectReportFileName(projectId, reportType, format, projectName = 'project') {
  return `${slugify(projectName)}-${reportType}-report.${FILE_EXTENSIONS[format]}`;
}

/**
 * @param {string | number} projectId
 * @param {'progress' | 'final'} reportType
 * @param {'pdf' | 'excel' | 'docx'} format
 * @param {string} [projectName]
 */
export async function downloadProjectReport(projectId, reportType, format, projectName = 'project') {
  const path = getProjectReportPath(projectId, reportType, format);
  const filename = getProjectReportFileName(projectId, reportType, format, projectName);

  await downloadAuthenticatedFile(path, filename);
}
