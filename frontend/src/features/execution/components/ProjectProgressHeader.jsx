import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ProgressBar } from '../../../components/ui/ProgressBar';
import { computeOverallImplementationStatus } from '../utils/progressUtils';

export function ProjectProgressHeader({ project, showOverallProgress = false }) {
  if (!project) return null;

  const overallProgress = computeOverallImplementationStatus(project.activities);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 rounded-lg border border-line bg-paper px-4 py-3 text-sm">
        <div>
          <span className="text-ink-muted">Project: </span>
          <span className="font-medium text-ink">{project.projectName}</span>
        </div>
        <div>
          <span className="text-ink-muted">Category: </span>
          <span className="status-badge status-blue">{project.category}</span>
        </div>
        <div>
          <span className="text-ink-muted">Project Activity: </span>
          <span className="font-medium text-ink">{project.projectActivity}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-ink-muted">Project Status:</span>
          <StatusBadge status={project.projectStatus} />
        </div>
      </div>

      {showOverallProgress && (
        <div className="rounded-lg border border-line bg-surface px-4 py-3">
          <p className="m-0 mb-2 text-sm font-medium text-ink">Overall Implementation Status</p>
          <ProgressBar value={overallProgress} className="max-w-md" />
        </div>
      )}
    </div>
  );
}

export default ProjectProgressHeader;
