from django.contrib import admin

from apps.Auth.models import PasswordResetChallenge, UserProfile


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "role", "requested_role", "employee_id", "joined_at")
    list_filter = ("role", "requested_role")
    search_fields = ("user__email", "user__first_name", "user__last_name", "employee_id")


@admin.register(PasswordResetChallenge)
class PasswordResetChallengeAdmin(admin.ModelAdmin):
    list_display = ("user", "created_at", "expires_at", "attempts", "is_used")
    readonly_fields = (
        "user",
        "code_hash",
        "expires_at",
        "attempts",
        "verified_at",
        "recovery_token_hash",
        "recovery_expires_at",
        "created_at",
        "is_used",
    )
