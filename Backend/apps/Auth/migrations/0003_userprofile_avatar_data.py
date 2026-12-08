from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_userprofile_requested_role"),
    ]

    operations = [
        migrations.AddField(
            model_name="userprofile",
            name="avatar_data",
            field=models.TextField(blank=True, default=""),
        ),
    ]
