import { useEffect, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { DashboardSkeleton } from './DashboardSkeleton';
import { DashboardTableModal } from './DashboardTableModal';
import { StatCard } from './StatCard';
import { ClosureTable } from '../../closure/components/ClosureTable';
import { loadClosureProjects, selectClosureProjects, selectClosureStatus } from '../../closure/store/closureSlice';
import { PrImplementationPlanTable } from '../../implementation-plan/components/PrImplementationPlanTable';
import {
  loadImplementationPlans,
  selectImplementationPlans,
  selectImplementationPlansStatus,
} from '../../implementation-plan/store/implementationPlanSlice';
import { RegistrationTable } from '../../registration/components/RegistrationTable';
import {
  loadRegistrations,
  selectRegistrations,
  selectRegistrationsStatus,
} from '../../registration/store/registrationSlice';
import { ApproveRtmProjectsTable } from '../../rtm/components/ApproveRtmProjectsTable';
import {
  loadRtmProjectsForReviewer,
  selectRtmProjects,
  selectRtmStatus,
} from '../../rtm/store/rtmSlice';
import { FileCheck, FileText, ClipboardCheck, XCircle } from 'lucide-react';

const PENDING_REGISTRATION_STATUSES = ['Draft', 'Blocked'];

export function PrDashboard() {
  const dispatch = useAppDispatch();
  const registrations = useAppSelector(selectRegistrations);
  const registrationStatus = useAppSelector(selectRegistrationsStatus);
  const plans = useAppSelector(selectImplementationPlans);
  const plansStatus = useAppSelector(selectImplementationPlansStatus);
  const rtmProjects = useAppSelector(selectRtmProjects);
  const rtmStatus = useAppSelector(selectRtmStatus);
  const closureProjects = useAppSelector(selectClosureProjects);
  const closureStatus = useAppSelector(selectClosureStatus);
  const [activeModal, setActiveModal] = useState(null);

  const isLoading =
    registrationStatus === 'loading' ||
    registrationStatus === 'idle' ||
    plansStatus === 'loading' ||
    plansStatus === 'idle' ||
    rtmStatus === 'loading' ||
    rtmStatus === 'idle' ||
    closureStatus === 'loading' ||
    closureStatus === 'idle';

  useEffect(() => {
    dispatch(loadRegistrations());
    dispatch(loadImplementationPlans());
    dispatch(loadRtmProjectsForReviewer());
    dispatch(loadClosureProjects());
  }, [dispatch]);

  const pendingRegistrations = registrations.filter((item) =>
    PENDING_REGISTRATION_STATUSES.includes(item.status)
  ).length;

  const isPlanPending = (item) =>
    ['Submitted', 'Pending Review'].includes(item.status);
  const plansToReview = plans.filter(isPlanPending).length;
  const isRtmPending = (item) =>
    ['Pending Review', 'Submitted'].includes(item.reviewerRtmStatus ?? item.rtmStatus ?? '');

  const rtmPending = rtmProjects.filter(isRtmPending).length;
  const readyToClose = closureProjects.filter((item) => item.status === 'Ready to Close').length;

  const closeModal = () => setActiveModal(null);

  return (
    <>
      {isLoading ? (
        <DashboardSkeleton />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="Pending Registrations"
            value={pendingRegistrations}
            onClick={() => setActiveModal('pending-registrations')}
            icon={FileCheck}
          />
          <StatCard
            label="Plans To Review"
            value={plansToReview}
            onClick={() => setActiveModal('plans-to-review')}
            icon={FileText}
          />
          <StatCard
            label="RTM Approvals Pending"
            value={rtmPending}
            onClick={() => setActiveModal('rtm-pending')}
            icon={ClipboardCheck}
          />
          <StatCard
            label="Ready To Close"
            value={readyToClose}
            onClick={() => setActiveModal('ready-to-close')}
            icon={XCircle}
          />
        </div>
      )}

      <DashboardTableModal
        open={activeModal === 'pending-registrations'}
        title="Pending Registrations"
        onClose={closeModal}
      >
        <RegistrationTable
          items={registrations}
          preFilter={(item) => PENDING_REGISTRATION_STATUSES.includes(item.status)}
          showNewButton={false}
        />
      </DashboardTableModal>

      <DashboardTableModal
        open={activeModal === 'plans-to-review'}
        title="Plans To Review"
        onClose={closeModal}
      >
        <PrImplementationPlanTable
          items={plans}
          defaultStatus="Pending Review"
          preFilter={isPlanPending}
        />
      </DashboardTableModal>

      <DashboardTableModal
        open={activeModal === 'rtm-pending'}
        title="RTM Approvals Pending"
        onClose={closeModal}
      >
        <ApproveRtmProjectsTable
          projects={rtmProjects}
          onRefresh={() => dispatch(loadRtmProjectsForReviewer())}
        />
      </DashboardTableModal>

      <DashboardTableModal
        open={activeModal === 'ready-to-close'}
        title="Ready To Close"
        onClose={closeModal}
      >
        <ClosureTable
          items={closureProjects}
          defaultStatus="Ready to Close"
          preFilter={(item) => item.status === 'Ready to Close'}
        />
      </DashboardTableModal>
    </>
  );
}

export default PrDashboard;
