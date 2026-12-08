const authRoles = new Set(["admin", "management", "employee"]);

export function getAuthRole(value) {
  const role = typeof value === "string" ? value.toLowerCase() : "";
  return authRoles.has(role) ? role : "employee";
}
