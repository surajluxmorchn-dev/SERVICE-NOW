from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.Auth.models import AccessRequest
from apps.Sidebar.models import ManagementTeam

User = get_user_model()


class AccessRequestSerializer(serializers.ModelSerializer):
    userId = serializers.IntegerField(source="user_id", read_only=True)
    userName = serializers.SerializerMethodField()
    email = serializers.EmailField(source="user.email", read_only=True)
    requestedRole = serializers.CharField(source="requested_role", read_only=True)
    reviewComment = serializers.CharField(source="review_comment", read_only=True)
    reviewedBy = serializers.SerializerMethodField()
    reviewedAt = serializers.DateTimeField(source="reviewed_at", read_only=True)
    createdAt = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = AccessRequest
        fields = (
            "id",
            "userId",
            "userName",
            "email",
            "requestedRole",
            "status",
            "reviewComment",
            "reviewedBy",
            "reviewedAt",
            "createdAt",
        )

    def get_userName(self, request):
        return request.user.get_full_name().strip() or request.user.get_username()

    def get_reviewedBy(self, request):
        if not request.reviewed_by:
            return ""
        return request.reviewed_by.get_full_name().strip() or request.reviewed_by.get_username()


class AccessRequestReviewSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=("approved", "rejected"))
    teamIds = serializers.ListField(
        child=serializers.IntegerField(min_value=1),
        required=False,
        default=list,
    )
    comment = serializers.CharField(required=False, allow_blank=True, max_length=500)

    def validate(self, attrs):
        team_ids = set(attrs["teamIds"])
        teams = ManagementTeam.objects.filter(pk__in=team_ids)
        if teams.count() != len(team_ids):
            raise serializers.ValidationError({
                "teamIds": "Choose valid Management teams."
            })
        if attrs["decision"] == "approved" and not team_ids:
            raise serializers.ValidationError({
                "teamIds": "Select at least one team before approving Management access."
            })
        attrs["teams"] = teams
        return attrs
