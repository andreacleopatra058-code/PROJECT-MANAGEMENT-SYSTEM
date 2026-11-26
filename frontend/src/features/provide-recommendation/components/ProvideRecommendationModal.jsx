import { useEffect, useMemo, useState } from 'react';
import { Select } from 'antd';
import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';
import { ExecutionTransitionPanel } from './ExecutionTransitionPanel';
import { useAuth } from '../../authentication/hooks/useAuth';
import {
  DetailGroup,
  DetailRow,
  RegistrationViewLayout,
  ViewModalTable,
  ViewRemarksField,
} from '../../../components/ui/RegistrationViewParts';
import { withSerialNumberColumn } from '../../../components/ui/DataTable';
import { formatDate } from '../../../utils/dates';
import validateRemarks from '../../../utils/validateRemarks';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  clearSelectedRecommendation,
  loadRecommendationDetail,
  selectRecommendationMutationStatus,
  selectSelectedRecommendation,
  submitRecommendation,
} from '../store/recommendationSlice';
import {
  buildRecommendationMinutes,
  getRecommendationTypeForCategory,
  getRecommendationTypeOptions,
} from '../utils/recommendationUtils';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';

const activityColumns = withSerialNumberColumn([
  { title: 'Activity Name', dataIndex: 'name', key: 'name', ellipsis: { showTitle: true } },
  {
    title: 'Expected Deliverable',
    dataIndex: 'deliverable',
    key: 'deliverable',
    ellipsis: { showTitle: true },
  },
  {
    title: 'Planned Start Date',
    dataIndex: 'startDate',
    key: 'startDate',
    width: 150,
    render: (value) => formatDate(value),
  },
  {
    title: 'Planned End Date',
    dataIndex: 'endDate',
    key: 'endDate',
    width: 150,
    render: (value) => formatDate(value),
  },
  {
    title: 'Responsible Person',
    dataIndex: 'responsible',
    key: 'responsible',
    ellipsis: { showTitle: true },
  },
]);

export function ProvideRecommendationModal({ open, projectId, readOnly = false, onClose }) {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const item = useAppSelector(selectSelectedRecommendation);
  const mutationStatus = useAppSelector(selectRecommendationMutationStatus);
  const [formState, setFormState] = useState({ id: null, notes: '', type: null, error: '' });

  const alreadyRecommended = item?.recommendationStatus === 'Recommended';
  const isViewMode = readOnly || alreadyRecommended;
  const canTransition = user?.roles?.includes('pc') && alreadyRecommended;
  const recommendationOptions = useMemo(
    () => getRecommendationTypeOptions(item?.category),
    [item?.category]
  );
  const defaultType = item
    ? item.recommendationType ?? getRecommendationTypeForCategory(item.category)
    : null;
  const recommendationType = formState.id === item?.id ? formState.type : defaultType;
  const notes =
    formState.id === item?.id
      ? formState.notes
      : isViewMode
        ? item?.recommendationNotes ?? ''
        : '';
  const notesError = formState.id === item?.id ? formState.error : '';

  useEffect(() => {
    if (open && projectId) {
      dispatch(loadRecommendationDetail(projectId));
    }
    if (!open) {
      dispatch(clearSelectedRecommendation());
    }
  }, [open, projectId, dispatch]);

  const minutes = useMemo(() => (isViewMode ? buildRecommendationMinutes(item) : []), [item, isViewMode]);
  const documents = useMemo(
    () =>
      (item?.documents ?? []).map((document, index) => ({
        ...document,
        id: document.id ?? `${item.id}-doc-${index}`,
        label: document.label ?? document.name,
      })),
    [item]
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

  const handleSubmit = async () => {
    if (!item || isViewMode) return;

    const expectedType = getRecommendationTypeForCategory(item.category);
    if (!recommendationType || recommendationType !== expectedType) {
      notifyError(
        expectedType
          ? `Recommendation must be ${expectedType} for ${item.category} projects.`
          : 'Recommendation is required.'
      );
      return;
    }

    const remarkError = validateRemarks(notes);
    if (remarkError) {
      setFormState({
        id: item.id,
        notes,
        type: recommendationType,
        error: remarkError.replace('Remarks', 'Notes'),
      });
      return;
    }

    try {
      await dispatch(
        submitRecommendation({
          projectId: item.id,
          recommendationType,
          recommendationNotes: notes,
        })
      ).unwrap();
      notifySuccess('Recommendation submitted successfully.');
      if (!user?.roles?.includes('pc')) {
        onClose();
      }
    } catch (error) {
      notifyError(error || 'Failed to submit recommendation.');
    }
  };

  const projectDetails = item ? (
    <>
      <DetailGroup title="Project Information" status={item.recommendationStatus}>
        <DetailRow label="Project">
          <span className="font-medium text-maroon">{item.projectName}</span>
        </DetailRow>
        <DetailRow label="Category">
          <span>{item.category ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Project Type">
          <span>{item.projectType ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Project Reviewer">
          <span>{item.projectReviewer ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Project Planner">
          <span>{item.assignedPlanner ?? '—'}</span>
        </DetailRow>
        <DetailRow label="Project Coordinator">
          <span>{item.projectCoordinator ?? '—'}</span>
        </DetailRow>
      </DetailGroup>

      <DetailGroup title="Implementation Plan" status={item.planStatus}>
        <DetailRow label="RTM Status">
          <span>{item.rtmStatus ?? '—'}</span>
        </DetailRow>
        <ViewModalTable
          rowKey="id"
          columns={activityColumns}
          data={item.activities ?? []}
          emptyText="No activities listed."
        />
      </DetailGroup>

      <DetailGroup title="Recommendation">
        {isViewMode ? (
          <DetailRow label="Recommendation">
            <span>{item.recommendationType ?? '—'}</span>
          </DetailRow>
        ) : (
          <DetailRow label="Recommendation">
            <div className="max-w-md">
              <Select
                className="w-full"
                value={recommendationType}
                onChange={(value) =>
                  setFormState({
                    id: item.id,
                    notes,
                    type: value,
                    error: notesError,
                  })
                }
                options={recommendationOptions}
              />
            </div>
          </DetailRow>
        )}
      </DetailGroup>
    </>
  ) : null;

  if (!open) return null;

  if (isViewMode) {
    return (
      <RegistrationModalShell
        open={open}
        title="View Recommendation"
        subtitle={item?.projectName}
        width="95vw"
        bodyClassName="registration-modal-view-body"
        onCancel={onClose}
        loading={mutationStatus === 'loading'}
        showCancelAction
        cancelLabel="Close"
      >
        {item && (
          <RegistrationViewLayout
            minutes={minutes}
            documents={documents}
            onViewDocument={handleViewDocument}
            details={
              <>
                {projectDetails}
                {canTransition ? (
                  <ExecutionTransitionPanel projectId={item.id} onTransitioned={onClose} />
                ) : null}
              </>
            }
          />
        )}
      </RegistrationModalShell>
    );
  }

  return (
    <RegistrationModalShell
      open={open}
      title="Provide Recommendation"
      subtitle={item?.projectName}
      width="95vw"
      bodyClassName="registration-modal-view-body"
      onCancel={onClose}
      loading={mutationStatus === 'loading'}
      cancelLabel="Close"
      primaryAction={{
        label: 'Submit Recommendation',
        onClick: handleSubmit,
        disabled:
          !item ||
          alreadyRecommended ||
          !recommendationType ||
          recommendationType !== getRecommendationTypeForCategory(item?.category) ||
          Boolean(validateRemarks(notes)),
      }}
      showCancelAction
    >
      {item && (
        <RegistrationViewLayout
          showMinutes={false}
          documents={documents}
          onViewDocument={handleViewDocument}
          details={projectDetails}
          remarks={
            <ViewRemarksField
              label="Notes"
              value={notes}
              error={notesError}
              required
              placeholder="Enter recommendation notes..."
              onChange={(value) => {
                setFormState({
                  id: item.id,
                  notes: value,
                  type: recommendationType,
                  error: '',
                });
              }}
            />
          }
        />
      )}
    </RegistrationModalShell>
  );
}

export default ProvideRecommendationModal;
