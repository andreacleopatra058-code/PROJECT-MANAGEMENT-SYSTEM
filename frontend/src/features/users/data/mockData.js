/** @typedef {import('../../authentication/types/auth.types').ApiRole} ApiRole */

/**
 * @typedef {{ user_id: number; name: string; email: string; status: string; roles?: ApiRole[] }} MockUserRecord
 */

/** @type {MockUserRecord[]} */
export const initialUsers = [
  {
    user_id: 101,
    name: 'System Admin',
    email: 'admin@example.com',
    status: '1',
    roles: [
      { role_id: 1, name: 'admin', pivot: { status: 'active', revoked_at: null } },
      { role_id: 3, name: 'pr', pivot: { status: 'active', revoked_at: null } },
      { role_id: 4, name: 'pp', pivot: { status: 'active', revoked_at: null } },
      { role_id: 5, name: 'pc', pivot: { status: 'active', revoked_at: null } },
    ],
  },
  {
    user_id: 102,
    name: 'Asha Mbelwa',
    email: 'pr@example.com',
    status: '1',
    roles: [{ role_id: 3, name: 'pr', pivot: { status: 'active', revoked_at: null } }],
  },
  {
    user_id: 103,
    name: 'Neema Mwangi',
    email: 'pp@example.com',
    status: '1',
    roles: [{ role_id: 4, name: 'pp', pivot: { status: 'active', revoked_at: null } }],
  },
  {
    user_id: 104,
    name: 'Grace Mkumbo',
    email: 'pc@example.com',
    status: '1',
    roles: [{ role_id: 5, name: 'pc', pivot: { status: 'active', revoked_at: null } }],
  },
  {
    user_id: 105,
    name: 'Jordan Blake',
    email: 'user@example.com',
    status: '1',
    roles: [{ role_id: 2, name: 'user', pivot: { status: 'active', revoked_at: null } }],
  },
  {
    user_id: 106,
    name: 'Edor',
    email: 'EdorReviewer@nssf.test',
    status: '1',
    roles: [{ role_id: 3, name: 'pr', pivot: { status: 'active', revoked_at: null } }],
  },
  {
    user_id: 107,
    name: 'Kelvin Chief',
    email: 'chiefAdmin@nssf.test',
    status: '1',
    roles: [{ role_id: 1, name: 'admin', pivot: { status: 'active', revoked_at: null } }],
  },
];

export default initialUsers;
