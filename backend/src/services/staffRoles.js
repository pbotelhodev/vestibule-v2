// DB roles is the authoritative permission set. Keep scalar role compatibility
// only for old projections or tests that omit the array entirely.
const STAFF_ROLE_ORDER = Object.freeze(["ADMIN", "SALES", "AFFILIATE", "CONTENT"]);
const known = new Set(STAFF_ROLE_ORDER);

function rolesOf(staff) {
  if (!staff || typeof staff !== "object" || Array.isArray(staff)) return [];
  const roles = Object.hasOwn(staff, "roles") ? staff.roles : [staff.role];
  if (!Array.isArray(roles) || roles.length === 0 || roles.length > STAFF_ROLE_ORDER.length) return [];
  if (roles.some(role => !known.has(role)) || new Set(roles).size !== roles.length) return [];
  if (roles.includes("ADMIN") && roles.length !== 1) return [];
  return STAFF_ROLE_ORDER.filter(role => roles.includes(role));
}

function hasStaffRole(staff, ...allowed) {
  return rolesOf(staff).some(role => allowed.includes(role));
}

// A primary label or operation context is not an authorization check.
function operationRole(staff) {
  return rolesOf(staff)[0] || null;
}

module.exports = { rolesOf, hasStaffRole, operationRole, STAFF_ROLE_ORDER };
