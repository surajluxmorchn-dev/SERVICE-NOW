from django.db import migrations


ARTICLE_VIEW_BASELINES = {
    "reset-your-password": 2840,
    "set-up-multi-factor-authentication": 2130,
    "troubleshoot-office-wi-fi": 1875,
    "connect-to-company-vpn": 1420,
    "request-a-work-device": 1260,
    "install-approved-software": 1110,
    "report-suspicious-email": 980,
    "share-files-securely": 850,
    "track-a-support-ticket": 760,
    "prepare-for-your-first-day": 640,
    "request-an-it-purchase": 520,
    "return-or-transfer-it-equipment": 410,
    "clean-and-care-for-your-work-laptop": 380,
    "update-managed-software": 355,
    "report-a-slow-or-unreliable-network": 330,
    "request-access-to-a-shared-folder": 305,
    "secure-your-device-while-working-remotely": 280,
    "prepare-it-access-for-a-departing-colleague": 255,
    "find-help-in-the-self-service-portal": 230,
    "request-a-software-license": 205,
    "report-a-lost-or-missing-device": 180,
}


def seed_article_view_counts(apps, schema_editor):
    article_view_model = apps.get_model("common", "KnowledgeArticleView")
    article_view_model.objects.bulk_create(
        [
            article_view_model(slug=slug, views=views)
            for slug, views in ARTICLE_VIEW_BASELINES.items()
        ],
        ignore_conflicts=True,
    )


class Migration(migrations.Migration):
    dependencies = [
        ("common", "0001_initial"),
    ]

    operations = [
        migrations.RunPython(seed_article_view_counts, migrations.RunPython.noop),
    ]
