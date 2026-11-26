/** @type {import('../../authentication/types/auth.types').ApiRole[]} */
export const initialRoles = [
  { role_id: 1, name: 'admin', description: 'Full system access' },
  { role_id: 2, name: 'user', description: 'Standard authenticated user' },
  { role_id: 3, name: 'pr', description: 'Project Reviewer — reviews registrations, plans, RTM, and closure' },
  { role_id: 4, name: 'pp', description: 'Project Planner — creates and submits implementation plans' },
  { role_id: 5, name: 'pc', description: 'Project Approval — provides recommendations on approved plans' },
];

export default initialRoles;
