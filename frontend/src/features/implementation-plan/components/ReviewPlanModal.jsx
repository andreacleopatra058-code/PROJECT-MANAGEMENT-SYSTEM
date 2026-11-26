import { useEffect, useMemo, useState } from 'react';

import { Select } from 'antd';

import { RegistrationModalShell } from '../../registration/components/RegistrationModalShell';

import { ApprovedImplementationPlanView } from '../../shared/components/ApprovedImplementationPlanView';

import { ImplementationPlanReviewView } from '../../shared/components/ImplementationPlanReviewView';

import { validateMinuteRemarks } from '../../../utils/validateRemarks';

import { useAppDispatch, useAppSelector } from '../../../store/hooks';

import {

  clearSelectedPlan,

  loadImplementationPlanDetail,

  loadImplementationPlans,

  selectPlanMutationStatus,

  selectSelectedImplementationPlan,

  submitPlanReview,

} from '../store/implementationPlanSlice';
import { notifyError, notifySuccess } from '../../../lib/alerts';
import { requestAuthenticatedDocumentView } from '../../../components/document-viewer/authenticatedDocumentViewer';



function ApprovedPlanView({ plan, onViewDocument }) {

  return (

    <ApprovedImplementationPlanView

      plan={plan}

      plannerRemarks={plan?.plannerRemarks ?? plan?.remarks}

      onViewDocument={onViewDocument}

    />

  );

}



export function ReviewPlanModal({

  open,

  plans = [],

  initialPlan = null,

  mode = 'review',

  onClose,

}) {

  const dispatch = useAppDispatch();

  const plan = useAppSelector(selectSelectedImplementationPlan);

  const mutationStatus = useAppSelector(selectPlanMutationStatus);

  const [pickedPlanId, setPickedPlanId] = useState(null);

  const [comments, setComments] = useState('');

  const [commentsError, setCommentsError] = useState('');

  const isReviewMode = mode === 'review';

  const isApprovedViewShell = mode === 'view' && initialPlan?.status === 'Approved';

  const isReturnedViewShell = mode === 'view' && initialPlan?.status === 'Returned';

  const isPlanViewShell = isApprovedViewShell || isReturnedViewShell;

  const displayPlan = plan ?? initialPlan;

  const canReview =
    isReviewMode && ['Submitted', 'Pending Review'].includes(plan?.status);

  const showProjectPicker = isReviewMode && !initialPlan;

  const activePlanId = initialPlan?.id ?? pickedPlanId ?? null;



  const projectSelectOptions = useMemo(

    () =>

      plans

        .filter((item) => ['Submitted', 'Pending Review'].includes(item.status))

        .map((item) => ({

          label: item.projectName,

          value: item.id,

        })),

    [plans]

  );



  useEffect(() => {

    if (!open) {

      dispatch(clearSelectedPlan());

      setPickedPlanId(null);

      setComments('');

      setCommentsError('');

      return;

    }



    setPickedPlanId(initialPlan?.id ?? null);

    setComments('');

    setCommentsError('');

  }, [open, initialPlan, dispatch]);



  useEffect(() => {

    if (!open || !activePlanId) {

      if (!activePlanId) {

        dispatch(clearSelectedPlan());

      }

      return;

    }



    dispatch(loadImplementationPlanDetail(activePlanId));

  }, [open, activePlanId, dispatch]);



  const modalTitle = isReviewMode

    ? 'Review Implementation Plan'

    : initialPlan?.status === 'Returned' || plan?.status === 'Returned'

      ? 'View Returned Plan'

      : 'View Approved Plan';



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



  const handleDecision = async (decision) => {

    if (!plan?.id) return;



    const remarkError = validateMinuteRemarks(comments);

    if (remarkError) {

      setCommentsError(remarkError);

      return;

    }



    try {

      await dispatch(submitPlanReview({ id: plan.id, decision, comments })).unwrap();

      await dispatch(loadImplementationPlans());

      notifySuccess(

        decision === 'approve'

          ? `Plan approved for ${plan.projectName}.`

          : `Plan returned to planner for ${plan.projectName}.`

      );

      onClose();

    } catch (error) {

      notifyError(error || 'Failed to submit review.');

    }

  };



  if (isPlanViewShell) {

    return (

      <RegistrationModalShell

        open={open}

        title={modalTitle}

        width="95vw"

        bodyClassName="registration-modal-view-body"

        onCancel={onClose}

        loading={mutationStatus === 'loading'}

        showCancelAction

        cancelLabel="Close"

      >

        {displayPlan && (

          <ApprovedPlanView plan={displayPlan} onViewDocument={handleViewDocument} />

        )}

      </RegistrationModalShell>

    );

  }



  return (

    <RegistrationModalShell

      open={open}

      title={modalTitle}

      width="95vw"

      bodyClassName="registration-modal-view-body"

      onCancel={onClose}

      loading={mutationStatus === 'loading'}

      primaryAction={

        canReview

          ? {

              label: 'Approve',

              onClick: () => handleDecision('approve'),

              disabled: !plan || Boolean(validateMinuteRemarks(comments)),

            }

          : undefined

      }

      secondaryActions={

        canReview

          ? [

              {

                label: 'Return',

                onClick: () => handleDecision('return'),

                disabled: !plan || Boolean(validateMinuteRemarks(comments)),

                className: '!border-amber-500 !text-amber-700 hover:!bg-amber-50 hover:!border-amber-600',

              },

            ]

          : []

      }

      showCancelAction={true}

      cancelLabel="Close"

    >

      <div className="space-y-5">

        {showProjectPicker && (

          <div className="max-w-md">

            <label className="mb-1 block text-sm font-medium text-ink">Project</label>

            <Select

              className="w-full"

              placeholder="Select project to review"

              value={pickedPlanId}

              onChange={setPickedPlanId}

              options={projectSelectOptions}

              allowClear

            />

          </div>

        )}



        {plan && (

          <ImplementationPlanReviewView

            plan={plan}

            comments={comments}

            commentsError={commentsError}

            onCommentsChange={(value) => {

              setComments(value);

              if (commentsError) setCommentsError('');

            }}

            onViewDocument={handleViewDocument}

          />

        )}

      </div>

    </RegistrationModalShell>

  );

}



export default ReviewPlanModal;

