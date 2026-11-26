import { formatDate } from '../../../utils/dates';
import { API_ENDPOINTS } from '../../../constants/apiEndpoints';
import { notifyError } from '../../../lib/alerts';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';
import { fetchProjectDocuments } from '../../shared/api/projectsApi';
import { fetchRtmItemsByActivity } from '../api/rtmApi';

export function isServerBackedRtmDocument(doc) {
  if (!doc || doc.file instanceof File) return false;
  const documentId = doc.id ?? doc.project_document_id;
  return Boolean(documentId || doc.downloadPath || doc.download_url);
}

export function buildRtmActivityDocuments(requirements = [], projectId = null) {
  const seen = new Set();
  const documents = [];

  for (const item of requirements) {
    for (const [index, doc] of (item.documents ?? []).entries()) {
      if (!isServerBackedRtmDocument(doc)) continue;

      const id = String(doc.id ?? doc.project_document_id ?? `${item.id}-doc-${index}`);
      if (seen.has(id)) continue;
      seen.add(id);

      documents.push({
        ...doc,
        id: doc.id ?? doc.project_document_id ?? id,
        label: doc.label ?? doc.name ?? 'Document',
        name: doc.name ?? doc.label ?? 'Document',
        fileType:
          doc.fileType ?? doc.type ?? doc.name?.split('.').pop()?.toUpperCase() ?? 'PDF',
        downloadPath: resolveRtmDocumentDownloadPath(doc, projectId ?? item.projectId),
        requirementId: item.id,
        srsReference: item.srsReference,
      });
    }
  }

  return documents;
}

export async function fetchActivityRtmDocuments(projectId, activityId) {
  const items = await fetchRtmItemsByActivity(projectId, activityId);
  const documents = buildRtmActivityDocuments(items, projectId);
  if (documents.length > 0) {
    return documents;
  }

  const requirementIds = new Set(items.map((item) => String(item.id)));
  const projectDocs = await fetchProjectDocuments(projectId).catch(() => []);

  return projectDocs
    .filter((doc) => {
      const type = String(doc.type ?? doc.document_type ?? '').toLowerCase();
      const requirementId = String(doc.project_requirement_id ?? doc.projectRequirementId ?? '');
      return type === 'srs' && requirementIds.has(requirementId);
    })
    .map((doc, index) => {
      const documentId = doc.project_document_id ?? doc.id;
      return {
        id: documentId ?? `srs-${index}`,
        name: doc.name ?? doc.file_name ?? 'Document',
        label: doc.name ?? doc.file_name ?? 'Document',
        fileType: 'PDF',
        type: 'srs',
        downloadPath:
          doc.download_url ??
          doc.downloadPath ??
          (documentId
            ? API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(projectId, documentId)
            : null),
      };
    });
}

export function resolveRtmDocumentDownloadPath(document, projectId) {
  if (!document) return null;

  const documentId = document.id ?? document.project_document_id;
  return (
    document.downloadPath ??
    document.download_url ??
    (projectId && documentId
      ? API_ENDPOINTS.PROJECTS.DOCUMENT_DOWNLOAD(projectId, documentId)
      : null)
  );
}

export function openRtmDocument(document, projectId) {
  const downloadPath = resolveRtmDocumentDownloadPath(document, projectId);
  if (!downloadPath) {
    notifyError('Document download is not available.');
    return;
  }

  requestAuthenticatedDocumentView({
    url: downloadPath,
    fileName: document.name ?? document.fileName ?? 'document.pdf',
    title: document.label ?? document.name ?? 'RTM Document',
  });
}

function toMinuteEntry(entry, fallbackId) {
  return {
    id: entry.id ?? fallbackId,
    name: entry.name ?? entry.author ?? '—',
    role: entry.role ?? '—',
    date: entry.date ?? '',
    status: entry.status ?? '—',
    comment: entry.comment ?? entry.text ?? '',
  };
}

function buildMinutesFromHistory(rtmHistory = []) {
  return rtmHistory
    .filter((entry) => entry?.status || entry?.comment || entry?.text)
    .map((entry, index) => toMinuteEntry(entry, `rtm-history-${index}`));
}

function remarkEntryText(entry) {
  return String(entry?.text ?? entry?.remarks ?? entry?.remark ?? '').trim();
}

function buildMinutesFromRequirements(requirements = [], plannerName = 'Project Planner') {
  const minutes = [];

  for (const item of requirements) {
    if (item.remarks?.trim()) {
      minutes.push({
        id: `${item.id}-current-remarks`,
        name: item.submittedBy ?? plannerName,
        role: 'Project Planner',
        date: item.plannedStart ?? item.actualStart ?? '',
        status: 'Requirement Remarks',
        comment: `${item.srsReference}: ${item.remarks.trim()}`,
      });
    }

    for (const entry of item.remarksHistory ?? []) {
      const text = remarkEntryText(entry);
      if (!text) continue;
      minutes.push({
        id: entry.id ?? `${item.id}-${entry.date}-${minutes.length}`,
        name: entry.author ?? item.submittedBy ?? plannerName,
        role: 'Project Planner',
        date: entry.date ?? item.plannedStart ?? '',
        status: 'Requirement Remarks',
        comment: `${item.srsReference}: ${text}`,
      });
    }
  }

  return minutes;
}

function buildDerivedRtmMinutes({
  remarks = '',
  remarksHistory = [],
  plannerName = 'Project Planner',
  requirements = [],
  lastUpdated = '',
}) {
  const minutes = [];
  const submitted = requirements.filter((item) =>
    ['Pending Review', 'Approved', 'Rejected', 'Returned'].includes(item.reviewStatus)
  );

  if (submitted.length > 0) {
    minutes.push({
      id: 'rtm-submitted',
      name: plannerName,
      role: 'Project Planner',
      date: lastUpdated || submitted[0]?.plannedStart || '',
      status: 'RTM Submitted',
      comment: `${submitted.length} requirement(s) submitted for review.`,
    });
  }

  for (const item of requirements) {
    if (item.remarks?.trim()) {
      minutes.push({
        id: `${item.id}-planner-remarks`,
        name: item.submittedBy ?? plannerName,
        role: 'Project Planner',
        date: item.plannedStart ?? lastUpdated ?? '',
        status: 'Requirement Remarks',
        comment: `${item.srsReference}: ${item.remarks.trim()}`,
      });
    }
  }

  if (remarks?.trim()) {
    minutes.push({
      id: 'rtm-planner-remarks',
      name: plannerName,
      role: 'Project Planner',
      date: lastUpdated || '',
      status: 'RTM Remarks',
      comment: remarks.trim(),
    });
  }

  for (const entry of remarksHistory ?? []) {
    const text = remarkEntryText(entry);
    if (!text) continue;
    minutes.push({
      id: entry.id ?? `rtm-remark-${entry.date}`,
      name: entry.author ?? plannerName,
      role: 'Project Planner',
      date: entry.date ?? lastUpdated ?? '',
      status: 'Planner Remarks',
      comment: text,
    });
  }

  for (const item of requirements) {
    if (item.reviewStatus === 'Approved') {
      minutes.push({
        id: `${item.id}-approved`,
        name: item.reviewedByName ?? 'Project Reviewer',
        role: 'Project Reviewer',
        date: item.reviewedDate ?? lastUpdated ?? item.plannedEnd ?? '',
        status: 'Requirement Approved',
        comment:
          item.reviewComments?.trim() ||
          `${item.srsReference} approved.`,
      });
    }

    if (['Rejected', 'Returned'].includes(item.reviewStatus)) {
      minutes.push({
        id: `${item.id}-returned`,
        name: item.reviewedByName ?? 'Project Reviewer',
        role: 'Project Reviewer',
        date: item.reviewedDate ?? lastUpdated ?? item.plannedEnd ?? '',
        status:
          item.reviewStatus === 'Rejected' ? 'Requirement Rejected' : 'Requirement Returned',
        comment: item.reviewComments?.trim() || `${item.srsReference} returned for correction.`,
      });
    }
  }

  const reviewerStatuses = submitted.map((item) => item.reviewStatus);
  if (
    submitted.length > 0 &&
    reviewerStatuses.every((status) => status === 'Approved')
  ) {
    minutes.push({
      id: 'rtm-approved',
      name: submitted[0]?.reviewedByName ?? 'Project Reviewer',
      role: 'Project Reviewer',
      date: lastUpdated || submitted[submitted.length - 1]?.plannedEnd || '',
      status: 'RTM Approved',
      comment: 'All requirements approved. RTM accepted.',
    });
  } else if (
    submitted.some((item) => ['Returned', 'Rejected'].includes(item.reviewStatus))
  ) {
    minutes.push({
      id: 'rtm-returned',
      name:
        submitted.find((item) => item.reviewComments)?.reviewedByName ?? 'Project Reviewer',
      role: 'Project Reviewer',
      date: lastUpdated || '',
      status: 'RTM Returned',
      comment:
        submitted.find((item) => item.reviewComments)?.reviewComments?.trim() ||
        'RTM returned to planner for correction.',
    });
  }

  return minutes;
}

export function buildRtmActivityMinutes({
  remarks = '',
  remarksHistory = [],
  plannerName = 'Project Planner',
  requirements = [],
  lastUpdated = '',
  rtmHistory = [],
  projectMinutes = [],
  allowDerived = true,
}) {
  if (projectMinutes?.length) {
    return projectMinutes;
  }

  if (rtmHistory?.length) {
    return buildMinutesFromHistory(rtmHistory);
  }

  const requirementMinutes = buildMinutesFromRequirements(requirements, plannerName);
  if (requirementMinutes.length) {
    return requirementMinutes;
  }

  if (!allowDerived) {
    return [];
  }

  return buildDerivedRtmMinutes({
    remarks,
    remarksHistory,
    plannerName,
    requirements,
    lastUpdated,
  });
}

export function appendRtmHistory(meta, entry) {
  return [...(meta.rtmHistory ?? []), { id: `rtm-h-${Date.now()}`, ...entry }];
}

export function formatRtmDocumentDate(value) {
  return formatDate(value);
}

export function buildRequirementUpdateMinutes(item) {
  if (!item) return [];

  const minutes = [];

  if (item.remarks?.trim()) {
    minutes.push({
      id: `${item.id}-planner-remarks`,
      name: item.submittedBy ?? 'Project Planner',
      role: 'Project Planner',
      date: item.plannedStart ?? item.actualStart ?? '',
      status: 'Requirement Remarks',
      comment: item.remarks.trim(),
    });
  }

  for (const entry of item.remarksHistory ?? []) {
    const text = remarkEntryText(entry);
    if (!text) continue;
    minutes.push({
      id: entry.id ?? `${item.id}-${entry.date}`,
      name: entry.author ?? item.submittedBy ?? 'Project Planner',
      role: 'Project Planner',
      date: entry.date ?? '',
      status: 'Requirement Remarks',
      comment: text,
    });
  }

  return minutes;
}
