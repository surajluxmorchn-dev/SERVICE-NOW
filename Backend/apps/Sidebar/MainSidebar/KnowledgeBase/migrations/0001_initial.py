from django.db import migrations, models


ARTICLE_VIEW_BASELINES = {
    "reset-your-password": 2840,
    "troubleshoot-office-wi-fi": 1875,
    "request-a-work-device": 1260,
    "report-suspicious-email": 980,
    "share-files-securely": 850,
    "track-a-support-ticket": 760,
    "prepare-for-your-first-day": 640,
    "request-an-it-purchase": 520,
    "return-or-transfer-it-equipment": 410,
    "clean-and-care-for-your-work-laptop": 380,
    "report-a-slow-or-unreliable-network": 330,
    "request-access-to-a-shared-folder": 305,
    "secure-your-device-while-working-remotely": 280,
    "prepare-it-access-for-a-departing-colleague": 255,
    "find-help-in-the-self-service-portal": 230,
    "report-a-lost-or-missing-device": 180,
}


def transfer_article_view_counts(apps, schema_editor):
    database = schema_editor.connection.alias
    legacy_model = apps.get_model("common", "KnowledgeArticleView")
    knowledge_base_model = apps.get_model("knowledge_base", "KnowledgeArticleView")

    for slug, baseline in ARTICLE_VIEW_BASELINES.items():
        existing_count = (
            legacy_model.objects.using(database)
            .filter(slug=slug)
            .values_list("views", flat=True)
            .first()
        )
        knowledge_base_model.objects.using(database).update_or_create(
            slug=slug,
            defaults={"views": baseline if existing_count is None else existing_count},
        )


def restore_legacy_article_view_counts(apps, schema_editor):
    database = schema_editor.connection.alias
    legacy_model = apps.get_model("common", "KnowledgeArticleView")
    knowledge_base_model = apps.get_model("knowledge_base", "KnowledgeArticleView")

    for article in knowledge_base_model.objects.using(database).all():
        legacy_model.objects.using(database).update_or_create(
            slug=article.slug,
            defaults={"views": article.views},
        )


class Migration(migrations.Migration):
    initial = True

    dependencies = [
        ("common", "0002_seed_knowledge_article_view_counts"),
    ]

    operations = [
        migrations.CreateModel(
            name="KnowledgeArticleView",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                ("slug", models.SlugField(max_length=120, unique=True)),
                ("views", models.PositiveBigIntegerField(default=0)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
        ),
        migrations.RunPython(
            transfer_article_view_counts,
            restore_legacy_article_view_counts,
        ),
    ]
