import { apiClient } from '../../../lib/axios';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { unwrapApiData } from '../../../types/api.types';
import { unwrapList } from '../../../lib/apiHelpers';
import { mapDocument } from '../../registration/utils/registrationMappers';
import { fetchProjects } from '../../shared/api/projectsApi';
import { filterProjectsForUser } from '../../shared/api/workflowProjectsApi';
import { pickProjectId } from '../../shared/utils/projectMappers';

function mapDocumentRow(document, project) {
  const mapped = mapDocument(document);
  const projectId = pickProjectId(project);

  return {
    id: mapped.documentId ?? document.id ?? `${projectId}-${mapped.name}`,
    projectId,
    projectName: project.name ?? project.project_name ?? project.projectName ?? 'Untitled Project',
    activity:
      document.activity_name ??
      document.activityName ??
      document.plan_activity?.name ??
      project.activity_name ??
      '—',
    fileName: mapped.name ?? document.file_name ?? document.fileName ?? 'Document',
    uploadedDate: mapped.uploadedDate ?? document.created_at ?? document.uploaded_at ?? null,
    fileType: (mapped.type ?? document.file_type ?? document.fileType ?? 'PDF').toUpperCase(),
    downloadPath:
      mapped.downloadPath ??
      (projectId && (mapped.documentId ?? document.id)
        ? API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(projectId, mapped.documentId ?? document.id)
        : null),
  };
}

async function fetchDocumentsForProject(project) {
  const projectId = pickProjectId(project);
  const response = await apiClient.get(API_ENDPOINTS.PROJECTS.DOCUMENTS(projectId));
  const documents = unwrapList(unwrapApiData(response));
  return documents.map((document) => mapDocumentRow(document, project));
}

export async function fetchDocuments(userId) {
  const projects = await fetchProjects();
  const scoped = filterProjectsForUser(projects, userId, 'pp');
  const batches = await Promise.all(scoped.map(fetchDocumentsForProject));
  return batches.flat();
}

export async function fetchDocumentsForUser(userId) {
  return fetchDocuments(userId);
}

export async function fetchAllDocuments() {
  const projects = await fetchProjects();
  const batches = await Promise.all(projects.map(fetchDocumentsForProject));
  return batches.flat();
}
