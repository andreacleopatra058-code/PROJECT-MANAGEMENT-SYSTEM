import { StatusBadge } from '../../../components/ui/StatusBadge';
import { ProgressBar } from '../../../components/ui/ProgressBar';

export function RtmProjectHeader({ project, showOverallProgress = false, overallProgress = 0 }) {
  if (!project) return null;

  return (
    <div className="space-y-4">
      <div className="grid gap-3 rounded-lg border border-line bg-paper px-4 py-4 text-sm md:grid-cols-2">
        <div>
          <span className="text-ink-muted">Project: </span>
          <span className="font-medium text-ink">{project.projectName}</span>
        </div>
        <div>
          <span className="text-ink-muted">Project ID: </span>
          <span className="font-medium text-ink">{project.projectCode}</span>
        </div>
        <div>
          <span className="text-ink-muted">Category: </span>
          <span className="status-badge status-blue">{project.category}</span>
        </div>
        <div>
          <span className="text-ink-muted">Project Type: </span>
          <span className="font-medium text-ink">{project.projectType}</span>
        </div>
        <div>
          <span className="text-ink-muted">Activity: </span>
          <span className="font-medium text-ink">{project.projectActivity}</span>
        </div>
        <div>
          <span className="text-ink-muted">Assigned Planner: </span>
          <span className="font-medium text-ink">{project.assignedPlanner}</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-ink-muted">Project Status:</span>
          <StatusBadge status={project.projectStatus} />
        </div>
        {project.rtmStatus && (
          <div className="flex items-center gap-2">
            <span className="text-ink-muted">RTM Status:</span>
            <StatusBadge status={project.rtmStatus} />
          </div>
        )}
      </div>

      {showOverallProgress && (
        <div className="rounded-lg border border-line bg-surface px-4 py-3">
          <p className="m-0 mb-2 text-sm font-medium text-ink">Overall Project Implementation Status</p>
          <ProgressBar value={overallProgress} className="max-w-md" />
        </div>
      )}
    </div>
  );
}

export default RtmProjectHeader;
