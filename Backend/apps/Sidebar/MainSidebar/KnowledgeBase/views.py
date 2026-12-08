"""Knowledge Base browse and management endpoints."""

from django.db.models import F, Q, TextField
from django.db.models.functions import Cast
from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from apps.Sidebar.MainSidebar.KnowledgeBase.models import KnowledgeArticle
from apps.Sidebar.MainSidebar.KnowledgeBase.serializers import KnowledgeArticleSerializer
from apps.common.api.responses import api_response
from apps.common.utils import is_service_staff


class KnowledgeArticleListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        articles = KnowledgeArticle.objects.filter(is_published=True)
        category = request.query_params.get("category")
        query = request.query_params.get("search")
        if category:
            articles = articles.filter(category__iexact=category)
        if query:
            articles = articles.annotate(tags_text=Cast("tags", TextField())).filter(
                Q(title__icontains=query)
                | Q(summary__icontains=query)
                | Q(category__icontains=query)
                | Q(tags_text__icontains=query)
            )

        paginator = PageNumberPagination()
        page = paginator.paginate_queryset(articles, request)
        return api_response(
            data={
                "count": paginator.page.paginator.count,
                "next": paginator.get_next_link(),
                "previous": paginator.get_previous_link(),
                "results": KnowledgeArticleSerializer(page, many=True).data,
            }
        )

    def post(self, request):
        if not is_service_staff(request.user):
            return api_response(
                success=False,
                message="Only Admin and Management accounts can publish articles.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        serializer = KnowledgeArticleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        article = serializer.save(created_by=request.user)
        return api_response(
            data=KnowledgeArticleSerializer(article).data,
            message="Knowledge article created.",
            status_code=status.HTTP_201_CREATED,
        )


class KnowledgeArticleDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, slug):
        return get_object_or_404(
            KnowledgeArticle.objects.filter(is_published=True),
            slug=slug,
        )

    def get(self, request, slug):
        article = self.get_object(slug)
        KnowledgeArticle.objects.filter(pk=article.pk).update(views=F("views") + 1)
        article.refresh_from_db(fields=["views"])
        return api_response(data=KnowledgeArticleSerializer(article).data)

    def patch(self, request, slug):
        return self.update(request, slug, partial=True)

    def put(self, request, slug):
        return self.update(request, slug, partial=False)

    def delete(self, request, slug):
        if not is_service_staff(request.user):
            return api_response(
                success=False,
                message="Only Admin and Management accounts can remove articles.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        article = self.get_object(slug)
        article.is_published = False
        article.save(update_fields=["is_published"])
        return api_response(message="Knowledge article unpublished.")

    def update(self, request, slug, *, partial):
        if not is_service_staff(request.user):
            return api_response(
                success=False,
                message="Only Admin and Management accounts can edit articles.",
                status_code=status.HTTP_403_FORBIDDEN,
            )
        article = self.get_object(slug)
        serializer = KnowledgeArticleSerializer(
            article,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)
        return api_response(
            data=KnowledgeArticleSerializer(serializer.save()).data,
            message="Knowledge article updated.",
        )
