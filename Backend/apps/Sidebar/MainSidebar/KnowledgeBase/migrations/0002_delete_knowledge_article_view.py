from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("common", "0003_remove_knowledge_article_view"),
        ("knowledge_base", "0001_initial"),
    ]

    operations = [
        migrations.DeleteModel(
            name="KnowledgeArticleView",
        ),
    ]
