import { useCallback, useEffect, useMemo, useState } from 'react';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
  ViewRemarksField,
} from '../../../components/ui/RegistrationViewParts';
import { DocumentUploader } from '../../../components/ui/DocumentUploader';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { selectSelectedProgressProject } from '../store/executionSlice';
import { uploadClosureProjectDocument } from '../../closure/store/closureSlice';
import { fetchProjectDocuments } from '../../shared/api/projectsApi';
import { mapDocument } from '../../registration/utils/registrationMappers';
import {
  buildProjectProgressMinutes,
  enrichProgressProject,
} from '../utils/progressUtils';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import validateRemarks from '../../../utils/validateRemarks';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';
import { UpdateProgressActivitiesTable } from './UpdateProgressActivitiesTable';

export function UpdateProjectProgressModal({ open, project, mode = 'update', onClose }) {
  const dispatch = useAppDispatch();
  const selectedProject = useAppSelector(selectSelectedProgressProject);
  const source =
    selectedProject?.projectId === project?.projectId ? selectedProject : project;
  const activeProject = source ? enrichProgressProject(source) : null;
  const isViewMode = mode === 'view' || activeProject?.projectStatus === 'Completed';

  const activeProjectId = activeProject?.projectId ?? null;

  const [closureDocuments, setClosureDocuments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [closureRemarks, setClosureRemarks] = useState('');
  const [closureRemarksError, setClosureRemarksError] = useState('');

  const refreshClosureDocuments = useCallback(async () => {
    if (!activeProjectId) return;
    try {
      const documents = await fetchProjectDocuments(activeProjectId);
      setClosureDocuments(
        documents.filter((doc) => String(doc.type ?? '').startsWith('closure_')).map(mapDocument)
      );
    } catch {
      setClosureDocuments([]);
    }
  }, [activeProjectId]);

  useEffect(() => {
    if (open && !isViewMode) {
      refreshClosureDocuments();
    }
  }, [open, isViewMode, refreshClosureDocuments]);

  const handleUploadClosureDocument = async (file) => {
    if (!activeProject?.projectId) return;
    const remarkError = validateRemarks(closureRemarks);
    if (remarkError) {
      setClosureRemarksError(remarkError);
      return;
    }
    setUploading(true);
    try {
      await dispatch(
        uploadClosureProjectDocument({
          projectId: activeProject.projectId,
          file,
          remarks: closureRemarks,
        })
      ).unwrap();
      notifySuccess('Closure Document Uploaded.');
      setClosureRemarks('');
      await refreshClosureDocuments();
    } catch (error) {
      notifyError(error || 'Failed To Upload Closure Document.');
    } finally {
      setUploading(false);
    }
  };

  const minutes = useMemo(
    () => (isViewMode ? buildProjectProgressMinutes(activeProject) : []),
    [activeProject, isViewMode]
  );

  const documents = useMemo(
    () =>
      (activeProject?.activities ?? []).flatMap((activity) =>
        (activity.documents ?? [])
          .filter((document) => document.fileName)
          .map((document, index) => ({
            ...document,
            id: document.id ?? `${activity.id}-doc-${index}`,
            label: document.fileName ?? document.name,
          }))
      ),
    [activeProject]
  );

  const handleViewDocument = (document) => {
    if (!document.downloadPath) {
      notifyError('Document download path is unavailable.');
      return;
    }
    requestAuthenticatedDocumentView({
      url: document.downloadPath,
      fileName: document.fileName ?? document.name,
      title: document.name ?? 'Document',
    });
  };

  if (!open) return null;

  const details = activeProject ? (
    <>
      <DetailGroup title="Project Information" status={activeProject.projectStatus}>
        <DetailRow label="Project">
          <span className="font-medium text-maroon">{activeProject.projectName}</span>
        </DetailRow>
        <DetailRow label="Category">
          <span>{activeProject.category ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Project Type">
          <span>{activeProject.projectType ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Planner">
          <span>{activeProject.assignedPlanner ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Status">
          <span>{activeProject.projectStatus}</span>
        </DetailRow>
      </DetailGroup>

      <DetailGroup title="Activities">
        <UpdateProgressActivitiesTable project={activeProject} readOnly={isViewMode} />
      </DetailGroup>

      {!isViewMode && (
        <DetailGroup title="Closure Documents">
          <div className="space-y-3">
            {closureDocuments.map((doc) => (
              <DocumentUploader key={doc.documentId ?? doc.name} label={doc.name} mode="readOnly" value={doc} />
            ))}
            <ViewRemarksField
              value={closureRemarks}
              onChange={(value) => {
                setClosureRemarks(value);
                if (closureRemarksError) setClosureRemarksError('');
              }}
              required
              error={closureRemarksError}
              placeholder="Enter remarks about this closure document"
            />
            <DocumentUploader
              label="Upload Closure Document"
              mode="editable"
              value={null}
              onChange={(file) => file && handleUploadClosureDocument(file.file)}
            />
            {uploading && <p className="m-0 text-xs text-ink-muted">Uploading…</p>}
          </div>
        </DetailGroup>
      )}
    </>
  ) : null;

  return (
    <RegistrationModalShell
      open={open}
      title={isViewMode ? 'View Project Status' : 'Update Project Status'}
      subtitle={activeProject?.projectName}
      width="95vw"
      bodyClassName="registration-modal-view-body"
      onCancel={onClose}
      showCancelAction
      cancelLabel="Close"
    >
      {activeProject && (
        <RegistrationViewLayout
          showMinutes={isViewMode}
          minutes={minutes}
          documents={isViewMode ? documents : null}
          onViewDocument={handleViewDocument}
          details={details}
        />
      )}
    </RegistrationModalShell>
  );
}

export default UpdateProjectProgressModal;
