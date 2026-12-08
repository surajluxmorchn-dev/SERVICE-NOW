from django.apps import AppConfig


class AuthConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.Auth"
    label = "accounts"
    verbose_name = "Accounts"
