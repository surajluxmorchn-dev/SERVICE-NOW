from django.urls import path

from apps.Sidebar.MainSidebar.KnowledgeBase.views import (
    KnowledgeArticleDetailView,
    KnowledgeArticleListView,
)

urlpatterns = [
    path("", KnowledgeArticleListView.as_view(), name="knowledge-articles"),
    path("<slug:slug>/", KnowledgeArticleDetailView.as_view(), name="knowledge-article"),
]
