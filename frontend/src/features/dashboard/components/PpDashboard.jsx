import { useEffect, useMemo, useState } from 'react';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import { useAuth } from '../../authentication/hooks/useAuth';
import { DashboardSkeleton } from './DashboardSkeleton';
import { DashboardTableModal } from './DashboardTableModal';
import { StatCard } from './StatCard';
import { MyProjectsTable } from '../../my-projects/components/MyProjectsTable';
import { loadMyProjects, selectMyProjects, selectMyProjectsStatus } from '../../my-projects/store/myProjectsSlice';
import {
  PpImplementationPlanTable,
  planHasDueActivities,
} from '../../pp-implementation-plan/components/PpImplementationPlanTable';
import { loadPpPlans, selectPpPlans, selectPpPlansStatus } from '../../pp-implementation-plan/store/ppPlanSlice';
import { UpdateProjectProgressTable } from '../../execution/components/UpdateProjectProgressTable';
import {
  loadProjectProgress,
  selectProjectProgressList,
  selectProjectProgressStatus,
} from '../../execution/store/executionSlice';
import { deriveActivityStatus } from '../../execution/utils/progressUtils';
import { resolvePlannerId } from '../../shared/data/projects';
import { FolderOpen, AlertCircle, Activity, ClipboardCheck } from 'lucide-react';

export function PpDashboard() {
  const dispatch = useAppDispatch();
  const { user } = useAuth();
  const myProjects = useAppSelector(selectMyProjects);
  const myProjectsStatus = useAppSelector(selectMyProjectsStatus);
  const ppPlans = useAppSelector(selectPpPlans);
  const ppPlansStatus = useAppSelector(selectPpPlansStatus);
  const progressProjects = useAppSelector(selectProjectProgressList);
  const progressStatus = useAppSelector(selectProjectProgressStatus);
  const [activeModal, setActiveModal] = useState(null);

  useEffect(() => {
    if (user?.email) {
      dispatch(loadMyProjects({ email: user.email, userId: user.id, role: 'pp' }));
      const plannerId = resolvePlannerId(user);
      if (plannerId) {
        dispatch(loadPpPlans(plannerId));
        dispatch(loadProjectProgress(plannerId));
      }
    }
  }, [dispatch, user]);

  const isLoading =
    myProjectsStatus === 'loading' ||
    myProjectsStatus === 'idle' ||
    ppPlansStatus === 'loading' ||
    ppPlansStatus === 'idle' ||
    progressStatus === 'loading' ||
    progressStatus === 'idle';

  const activeProjects = useMemo(
    () => myProjects.filter((project) => project.status !== 'Blocked').length,
    [myProjects]
  );

  const plansWithDueActivities = useMemo(
    () => ppPlans.filter(planHasDueActivities).length,
    [ppPlans]
  );

  const activitiesInProgress = useMemo(
    () =>
      progressProjects.reduce((count, project) => {
        const ongoing = project.activities.filter(
          (activity) => deriveActivityStatus(activity.actualStart, activity.actualEnd) === 'Ongoing'
        ).length;
        return count + ongoing;
      }, 0),
    [progressProjects]
  );

  const progressUpdatesNeeded = useMemo(
    () =>
      progressProjects.reduce((count, project) => {
        const pending = project.activities.filter((activity) => {
          const status = deriveActivityStatus(activity.actualStart, activity.actualEnd);
          return status === 'Not Started' || status === 'Ongoing';
        }).length;
        return count + pending;
      }, 0),
    [progressProjects]
  );

  const closeModal = () => setActiveModal(null);

  return (
    <>
      {isLoading ? (
        <DashboardSkeleton />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <StatCard
            label="My Active Projects"
            value={activeProjects}
            compact
            onClick={() => setActiveModal('active-projects')}
            icon={FolderOpen}
          />
          <StatCard
            label="Plan Activities Due"
            value={plansWithDueActivities}
            compact
            onClick={() => setActiveModal('plan-activities-due')}
            icon={AlertCircle}
          />
          <StatCard
            label="Activities In Progress"
            value={activitiesInProgress}
            compact
            onClick={() => setActiveModal('activities-in-progress')}
            icon={Activity}
          />
          <StatCard
            label="Progress Updates Needed"
            value={progressUpdatesNeeded}
            compact
            onClick={() => setActiveModal('progress-updates')}
            icon={ClipboardCheck}
          />
        </div>
      )}

      <DashboardTableModal
        open={activeModal === 'active-projects'}
        title="My Active Projects"
        onClose={closeModal}
      >
        <MyProjectsTable
          items={myProjects}
          preFilter={(project) => project.status !== 'Blocked'}
        />
      </DashboardTableModal>

      <DashboardTableModal
        open={activeModal === 'plan-activities-due'}
        title="Plan Activities Due"
        onClose={closeModal}
      >
        <PpImplementationPlanTable
          items={ppPlans}
          preFilter={planHasDueActivities}
        />
      </DashboardTableModal>

      <DashboardTableModal
        open={activeModal === 'activities-in-progress'}
        title="Activities In Progress"
        onClose={closeModal}
      >
        <UpdateProjectProgressTable projects={progressProjects} />
      </DashboardTableModal>

      <DashboardTableModal
        open={activeModal === 'progress-updates'}
        title="Progress Updates Needed"
        onClose={closeModal}
      >
        <UpdateProjectProgressTable projects={progressProjects} />
      </DashboardTableModal>
    </>
  );
}

export default PpDashboard;
