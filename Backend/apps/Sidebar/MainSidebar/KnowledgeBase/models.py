"""Published knowledge articles."""

from django.conf import settings
from django.db import models


class KnowledgeArticle(models.Model):
    slug = models.SlugField(max_length=120, unique=True)
    title = models.CharField(max_length=180)
    summary = models.CharField(max_length=500)
    category = models.CharField(max_length=80)
    author = models.CharField(max_length=120, default="IT Service Desk")
    updated_at = models.DateField(auto_now=True)
    read_time = models.PositiveSmallIntegerField(default=1)
    tags = models.JSONField(default=list, blank=True)
    prerequisites = models.JSONField(default=list, blank=True)
    content = models.JSONField(default=list)
    views = models.PositiveBigIntegerField(default=0)
    is_published = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        related_name="knowledge_articles",
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-updated_at", "title"]

    def __str__(self):
        return self.title
