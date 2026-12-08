from apps.Sidebar.models import ManagementTeam


CATEGORY_TEAM_SLUGS = {
    "hardware": "hardware",
    "hardware issues": "hardware",
    "software": "software-applications",
    "software & applications": "software-applications",
    "software / application issues": "software-applications",
    "application": "software-applications",
    "network": "network-connectivity",
    "network & connectivity": "network-connectivity",
    "network issues": "network-connectivity",
    "connectivity": "network-connectivity",
    "account": "account-access",
    "authentication": "account-access",
    "accounts & access": "account-access",
    "account & access issues": "account-access",
}

TECHNICAL_CATEGORIES = {
    "hardware",
    "software & applications",
    "network & connectivity",
    "accounts & access",
    "cybersecurity",
    "authentication",
    "ui/ux",
    "reports",
    "feature request",
    "bug",
    "software",
    "account",
    "network",
    "report",
    "feature",
}


def get_team_for_category(category):
    slug = CATEGORY_TEAM_SLUGS.get((category or "").strip().casefold())
    if not slug:
        return None
    return ManagementTeam.objects.filter(slug=slug).first()


def get_category_group(category):
    normalized = (category or "").strip().casefold()
    if normalized in TECHNICAL_CATEGORIES:
        return "Technical"
    if normalized:
        return "Non-Technical"
    return ""
