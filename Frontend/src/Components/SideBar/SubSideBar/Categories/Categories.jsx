import { ArrowRight, FolderOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useApiList } from "../../../../hooks/useApiList";
import { knowledgeCategoryDescriptions } from "../../../../data/knowledgeCategoryDescriptions";
import { KnowledgeBasePage } from "../KnowledgeBaseCommon/KnowledgeBasePage";
import KnowledgeBaseManagement from "../KnowledgeBaseCommon/KnowledgeBaseManagement";
import "./Categories.css";

function Categories() {
  const [refreshKey, setRefreshKey] = useState(0);
  const { items: knowledgeArticles, loading, error } = useApiList("/knowledge/", {
    refreshKey,
  });
  const knowledgeCategories = [...new Set(knowledgeArticles.map((article) => article.category))]
    .sort((first, second) => first.localeCompare(second));

  return (
    <KnowledgeBasePage
      articles={knowledgeArticles}
      error={error}
      variant="categories"
      eyebrow="Explore by topic"
      title="Article Categories"
      description="Choose a topic to find the guides and answers most relevant to you."
    >
      <div className="knowledge-section-heading">
        <div>
          <h2>All categories</h2>
          <p>{knowledgeCategories.length} topics across the knowledge library.</p>
        </div>
      </div>

      {loading && <p role="status">Loading knowledge categories…</p>}
      <KnowledgeBaseManagement
        categories={knowledgeCategories}
        onArticleCreated={() => setRefreshKey((key) => key + 1)}
      />
      <div className="knowledge-category-grid">
        {knowledgeCategories.map((category) => {
          const articleCount = knowledgeArticles.filter((article) => article.category === category).length;
          const articleLabel = articleCount === 1 ? "article" : "articles";

          return (
            <Link
              className="knowledge-category-card"
              key={category}
              to={`/knowledge?category=${encodeURIComponent(category)}`}
            >
              <span className="knowledge-category-icon"><FolderOpen size={19} /></span>
              <h2>{category}</h2>
              <p>{knowledgeCategoryDescriptions[category] || `Guides and answers for ${category}.`}</p>
              <span className="knowledge-category-footer">
                {articleCount} {articleLabel}
                <ArrowRight size={15} aria-hidden="true" />
              </span>
            </Link>
          );
        })}
      </div>
    </KnowledgeBasePage>
  );
}

export default Categories;
