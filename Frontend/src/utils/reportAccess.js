export function canViewManagementReports(role) {
  return ["Admin", "Management", "Administrator", "Manager"].includes(role);
}
