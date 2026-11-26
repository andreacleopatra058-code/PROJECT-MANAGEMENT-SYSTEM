export function buildInitialDocuments(plannerId) {
  const documentsByPlanner = {
    'pp-1': [
      {
        id: 'doc-1',
        fileName: 'Requirements_Spec_v1.pdf',
        projectId: 'reg-1',
        projectName: 'NSSF Member Portal Upgrade',
        activity: 'Requirements Gathering',
        uploadedDate: '2026-01-15',
        fileType: 'PDF',
        size: 245000,
      },
      {
        id: 'doc-2',
        fileName: 'Portal_Mockups.pdf',
        projectId: 'reg-1',
        projectName: 'NSSF Member Portal Upgrade',
        activity: 'UI/UX Design',
        uploadedDate: '2026-02-01',
        fileType: 'PDF',
        size: 890000,
      },
      {
        id: 'doc-3',
        fileName: 'Auth_Module_Release.pdf',
        projectId: 'reg-1',
        projectName: 'NSSF Member Portal Upgrade',
        activity: 'Development Sprint 1',
        uploadedDate: '2026-02-20',
        fileType: 'PDF',
        size: 1200000,
      },
      {
        id: 'doc-4',
        fileName: 'Arusha_Site_Survey.pdf',
        projectId: 'reg-6',
        projectName: 'Arusha Branch CCTV & Access Control',
        activity: 'Site Survey',
        uploadedDate: '2026-01-25',
        fileType: 'PDF',
        size: 180000,
      },
      {
        id: 'doc-5',
        fileName: 'OTP_Auth_Evidence.pdf',
        projectId: 'reg-1',
        projectName: 'NSSF Member Portal Upgrade',
        activity: 'Auth Module',
        uploadedDate: '2026-02-10',
        fileType: 'PDF',
        size: 320000,
      },
    ],
    'pp-2': [
      {
        id: 'doc-6',
        fileName: 'Network_Design_Document.pdf',
        projectId: 'reg-2',
        projectName: 'Dodoma Branch Network Infrastructure',
        activity: 'Network Design',
        uploadedDate: '2025-11-20',
        fileType: 'PDF',
        size: 410000,
      },
    ],
  };

  return documentsByPlanner[plannerId] ?? [];
}
