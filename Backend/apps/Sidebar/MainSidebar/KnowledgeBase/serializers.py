"""API serialization for Knowledge Base articles."""

from django.utils.text import slugify

from rest_framework import serializers

from apps.Sidebar.MainSidebar.KnowledgeBase.models import KnowledgeArticle


class KnowledgeArticleSerializer(serializers.ModelSerializer):
    slug = serializers.SlugField(required=False, allow_blank=True)
    updatedAt = serializers.DateField(source="updated_at", read_only=True)
    readTime = serializers.IntegerField(source="read_time", required=False)

    class Meta:
        model = KnowledgeArticle
        fields = (
            "slug",
            "title",
            "summary",
            "category",
            "author",
            "updatedAt",
            "readTime",
            "tags",
            "prerequisites",
            "content",
            "views",
        )
        read_only_fields = ("views",)

    def validate_tags(self, value):
        if not all(isinstance(item, str) for item in value):
            raise serializers.ValidationError("Tags must be a list of strings.")
        return value

    def validate_content(self, value):
        if not value or not all(isinstance(item, str) for item in value):
            raise serializers.ValidationError("Content must be a non-empty list of strings.")
        return value

    def create(self, validated_data):
        if not validated_data.get("slug"):
            base_slug = slugify(validated_data["title"])[:120].strip("-") or "article"
            slug = base_slug
            suffix = 2
            while KnowledgeArticle.objects.filter(slug=slug).exists():
                suffix_text = f"-{suffix}"
                slug = f"{base_slug[:120 - len(suffix_text)]}{suffix_text}"
                suffix += 1
            validated_data["slug"] = slug

        return super().create(validated_data)

