import { buildMyProjects } from '../../shared/data/projects';

export function getInitialMyProjects(plannerId) {
  return buildMyProjects(plannerId);
}
