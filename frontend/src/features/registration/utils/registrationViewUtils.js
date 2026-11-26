import { getDocumentDownloadPath } from '../api/registrationApi';
import { inferDocumentKeyFromText, mapDocument } from './registrationMappers';

export const DOCUMENT_FIELDS = [
  { key: 'conceptNote', label: 'Concept Note' },
  { key: 'egaLetter', label: 'eGA Letter' },
  { key: 'feasibilityStudy', label: 'Feasibility Study' },
];

export function formatBudget(amount) {
  if (amount == null || amount === '') return '—';
  return `TZS ${Number(amount).toLocaleString()}`;
}

function resolveDownloadPath(projectId, file, mapped) {
  if (file?.downloadPath) return file.downloadPath;
  if (mapped?.downloadPath) return mapped.downloadPath;
  if (file?.previewUrl) return file.previewUrl;
  if (file?.url) return file.url;

  if (projectId && (file?.documentId ?? mapped?.documentId)) {
    return getDocumentDownloadPath(projectId, file?.documentId ?? mapped.documentId);
  }

  return null;
}

export function getRegistrationDocuments(record) {
  if (!record) return [];

  /** @type {Record<string, Record<string, unknown>>} */
  const byKey = {};
  const rawList = Array.isArray(record.documentsList) ? record.documentsList : [];

  DOCUMENT_FIELDS.forEach(({ key, label }) => {
    const file = record[key];
    if (file?.documentId || file?.name) {
      byKey[key] = { key, label, ...file };
    }
  });

  rawList.forEach((raw) => {
    if (!raw || typeof raw !== 'object') return;

    const mapped = mapDocument(raw);
    const key =
      mapped.key ??
      inferDocumentKeyFromText(
        raw.type ?? raw.document_type ?? raw.documentType ?? raw.name ?? raw.label
      );

    if (!key || !DOCUMENT_FIELDS.some((field) => field.key === key)) return;

    const label = DOCUMENT_FIELDS.find((field) => field.key === key)?.label ?? key;
    const existing = byKey[key] ?? {};

    byKey[key] = {
      key,
      label,
      name: mapped.name ?? existing.name,
      documentId: mapped.documentId ?? existing.documentId,
      downloadPath: mapped.downloadPath ?? existing.downloadPath,
      previewUrl: mapped.previewUrl ?? existing.previewUrl ?? existing.url,
      raw,
    };
  });

  return DOCUMENT_FIELDS.map(({ key, label }) => {
    const file = byKey[key];
    if (!file?.documentId && !file?.name) return null;

    const mapped = file.raw ? mapDocument(file.raw) : mapDocument({ type: key, ...file });
    const downloadPath = resolveDownloadPath(record.id, file, mapped);

    return {
      key,
      label,
      name: file.name ?? mapped.name ?? `${label}.pdf`,
      documentId: file.documentId ?? mapped.documentId ?? null,
      downloadPath,
      previewUrl: file.previewUrl ?? file.url ?? mapped.previewUrl ?? null,
    };
  }).filter(Boolean);
}

export function buildRegistrationMinutes(record, allUsers = []) {
  if (!record) return [];

  const getUserName = (idOrName) => {
    if (!idOrName) return 'DICT Officer';
    const match = allUsers.find(
      (u) => String(u.id) === String(idOrName) || String(u.name) === String(idOrName)
    );
    return match ? match.name : idOrName;
  };

  const minutes = [
    {
      id: 'initiated',
      name: getUserName(record.registeredBy),
      role: 'Registration Initiator',
      date: record.dateRegistered,
      status: 'Initiated',
    },
  ];

  if (record.status !== 'Draft') {
    minutes.push({
      id: 'registered',
      name: getUserName(record.registeredBy),
      role: 'Registration Initiator',
      date: record.dateRegistered,
      status: 'Registered',
    });
  }

  if (record.assignedPlanner) {
    minutes.push({
      id: 'assigned',
      name: getUserName(record.assignedPlanner),
      role: 'Project Planner',
      date: record.dateRegistered,
      status: 'Assigned',
    });
  }

  if (record.planStatus === 'Approved' && record.planApprovedDate) {
    minutes.push({
      id: 'plan-approved',
      name: getUserName(record.assignedPlanner) ?? 'Project Planner',
      role: 'Project Planner',
      date: record.planApprovedDate,
      status: 'Plan Approved',
    });
  }

  if (record.recommendationStatus === 'Recommended') {
    minutes.push({
      id: 'recommended',
      name: 'Recommendation Panel',
      role: record.recommendationType ?? 'Reviewer',
      date: record.planApprovedDate ?? record.dateRegistered,
      status: 'Recommended',
      comment: record.recommendationNotes,
    });
  } else if (record.recommendationStatus === 'Awaiting Recommendation') {
    minutes.push({
      id: 'awaiting-recommendation',
      name: 'Recommendation Panel',
      role: 'Reviewer',
      date: record.planApprovedDate ?? record.dateRegistered,
      status: 'Awaiting Recommendation',
    });
  }

  if (record.status === 'Blocked') {
    minutes.push({
      id: 'blocked',
      name: 'Gate Review',
      role: 'System',
      date: record.dateRegistered,
      status: 'Blocked',
      comment: 'Registration blocked pending resolution.',
    });
  }

  return minutes;
}

export function getTeamMembers(record, allMembers = []) {
  if (record?.teamMembersList?.length) {
    return record.teamMembersList.map((member) => {
      const match = allMembers.find(
        (item) => String(item.id) === String(member.id) || String(item.name) === String(member.name)
      );
      return match ? { ...member, name: match.name } : member;
    });
  }

  if (!record?.teamMemberIds?.length) {
    if (record?.assignedPlanner) {
      const match = allMembers.find(
        (item) =>
          String(item.id) === String(record.assignedPlannerId) ||
          String(item.id) === String(record.assignedPlanner)
      );
      return [
        {
          id: record.assignedPlannerId ?? 'planner',
          name: match ? match.name : record.assignedPlanner,
        },
      ];
    }
    return [];
  }

  return record.teamMemberIds.map((id) => {
    const member = allMembers.find((item) => String(item.id) === String(id));
    return member ?? { id, name: `User ${id}` };
  });
}
