export const ticketCategoryGroups = {
  Technical: [
    "Hardware",
    "Software & Applications",
    "Network & Connectivity",
    "Accounts & Access",
    "Cybersecurity"
  ],
  "Non-Technical": [
    "Onboarding & Offboarding",
    "IT Training & Guidance",
    "IT Procurement",
    "IT Policy & Compliance",
    "Asset Coordination"
  ]
};

const legacyCategoryGroups = {
  Authentication: "Technical",
  "UI/UX": "Technical",
  Reports: "Technical",
  "Feature Request": "Technical",
  Bug: "Technical",
  Software: "Technical",
  Account: "Technical",
  Network: "Technical",
  Report: "Technical",
  Feature: "Technical",
  Other: "Non-Technical"
};

export const ticketCategoryGroupNames = Object.keys(ticketCategoryGroups);
export const ticketCategories = Object.values(ticketCategoryGroups).flat();

export function getTicketCategoryGroup(category) {
  return ticketCategoryGroupNames.find((group) =>
    ticketCategoryGroups[group].includes(category)
  ) || legacyCategoryGroups[category] || "";
}
