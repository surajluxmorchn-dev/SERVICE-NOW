from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("common", "0002_seed_knowledge_article_view_counts"),
        ("knowledge_base", "0001_initial"),
    ]

    operations = [
        migrations.DeleteModel(
            name="KnowledgeArticleView",
        ),
    ]
