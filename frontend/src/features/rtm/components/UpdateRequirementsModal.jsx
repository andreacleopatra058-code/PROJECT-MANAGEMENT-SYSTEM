import { useEffect, useMemo } from 'react';
import { FormModal } from '../../../components/ui/FormModal';
import { useAppDispatch, useAppSelector } from '../../../store/hooks';
import {
  loadRtmProjectRequirements,
  selectRtmItems,
  setSelectedRtmProject,
} from '../store/rtmSlice';
import { computeOverallImplementationStatus, getRequirementsForProject } from '../utils/rtmUtils';
import { RtmProjectHeader } from './RtmProjectHeader';
import { UpdateRequirementsInnerTable } from './UpdateRequirementsInnerTable';

export function UpdateRequirementsModal({ open, project, onClose }) {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectRtmItems);

  useEffect(() => {
    if (open && project?.projectId) {
      dispatch(setSelectedRtmProject(project.projectId));
      dispatch(loadRtmProjectRequirements(project.projectId));
    }
    if (!open) {
      dispatch(setSelectedRtmProject(null));
    }
  }, [open, project?.projectId, dispatch]);

  const overallProgress = useMemo(() => {
    const approved = getRequirementsForProject(items, project?.projectId).filter(
      (item) => item.reviewStatus === 'Approved'
    );
    return computeOverallImplementationStatus(approved);
  }, [items, project?.projectId]);

  return (
    <FormModal
      open={open}
      title="Update Requirements"
      width={1000}
      onCancel={onClose}
      cancelLabel="Close"
      showCancelAction
    >
      {project && (
        <div className="flex flex-col gap-4">
          <RtmProjectHeader
            project={project}
            showOverallProgress
            overallProgress={overallProgress}
          />
          <UpdateRequirementsInnerTable project={project} items={items} />
        </div>
      )}
    </FormModal>
  );
}

export default UpdateRequirementsModal;
