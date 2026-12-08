import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Sparkles } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useApiList } from "../../../../hooks/useApiList";
import { matchesSearch } from "../../../../utils/matchesSearch";
import { ArticleCard, KnowledgeBasePage } from "../KnowledgeBaseCommon/KnowledgeBasePage";
import KnowledgeBaseManagement from "../KnowledgeBaseCommon/KnowledgeBaseManagement";
import "./AllArticles.css";

function AllArticles() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [categoryOpen, setCategoryOpen] = useState(false);
  const searchRef = useRef(null);
  const categoryRef = useRef(null);
  const categoryTriggerRef = useRef(null);
  const categoryMenuRef = useRef(null);
  const searchTerm = searchParams.get("search") || "";
  const selectedCategory = searchParams.get("category") || "";
  const [now, setNow] = useState(() => Date.now());
  const [refreshKey, setRefreshKey] = useState(0);
  const { items: knowledgeArticles, loading, error } = useApiList("/knowledge/", {
    refreshKey,
  });
  const knowledgeCategories = [...new Set(knowledgeArticles.map((article) => article.category))]
    .sort((first, second) => first.localeCompare(second));
  const suggestions = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return [];

    return knowledgeArticles.filter((article) =>
      matchesSearch(query, article.title, article.summary, article.category, ...article.tags)
    ).slice(0, 6);
  }, [searchTerm, knowledgeArticles]);
  const visibleArticles = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    return knowledgeArticles.filter((article) => {
      const matchesCategory = !selectedCategory || article.category === selectedCategory;
      const matchesQuery = !query || matchesSearch(
        query,
        article.title,
        article.summary,
        article.category,
        ...article.tags
      );
      return matchesCategory && matchesQuery;
    });
  }, [searchTerm, selectedCategory, knowledgeArticles]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const closeMenusOutside = (event) => {
      if (!searchRef.current?.contains(event.target)) setSuggestionsOpen(false);
      if (!categoryRef.current?.contains(event.target)) setCategoryOpen(false);
    };

    document.addEventListener("pointerdown", closeMenusOutside);
    return () => document.removeEventListener("pointerdown", closeMenusOutside);
  }, []);

  const updateSearch = (value) => {
    const nextParams = new URLSearchParams(searchParams);
    if (value) {
      nextParams.set("search", value);
    } else {
      nextParams.delete("search");
    }
    setSearchParams(nextParams, { replace: true });
    setActiveSuggestion(-1);
  };

  const updateCategory = (category) => {
    const nextParams = new URLSearchParams(searchParams);
    if (category) {
      nextParams.set("category", category);
    } else {
      nextParams.delete("category");
    }
    setSearchParams(nextParams, { replace: true });
    setCategoryOpen(false);
    categoryTriggerRef.current?.focus();
  };

  const selectSuggestion = (article) => {
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set("search", article.title);
    nextParams.delete("category");
    setSearchParams(nextParams, { replace: true });
    setSuggestionsOpen(false);
    setActiveSuggestion(-1);
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "ArrowDown" && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) => (index + 1) % suggestions.length);
    } else if (event.key === "ArrowUp" && suggestions.length) {
      event.preventDefault();
      setActiveSuggestion((index) => index <= 0 ? suggestions.length - 1 : index - 1);
    } else if (event.key === "Enter" && suggestions.length) {
      event.preventDefault();
      selectSuggestion(suggestions[activeSuggestion < 0 ? 0 : activeSuggestion]);
    } else if (event.key === "Escape") {
      setSuggestionsOpen(false);
      setActiveSuggestion(-1);
    }
  };

  const handleCategoryMenuKeyDown = (event) => {
    const options = Array.from(
      categoryMenuRef.current?.querySelectorAll('[role="option"]') || []
    );
    const currentIndex = options.indexOf(document.activeElement);
    let nextIndex;

    if (event.key === "ArrowDown") nextIndex = Math.min(currentIndex + 1, options.length - 1);
    else if (event.key === "ArrowUp") nextIndex = Math.max(currentIndex - 1, 0);
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = options.length - 1;
    else if (event.key === "Escape") {
      event.preventDefault();
      setCategoryOpen(false);
      categoryTriggerRef.current?.focus();
      return;
    } else {
      return;
    }

    event.preventDefault();
    options[nextIndex]?.focus();
  };

  return (
    <KnowledgeBasePage
      articles={knowledgeArticles}
      error={error}
      variant="all-articles"
      eyebrow="Knowledge Base"
      title="All Articles"
      description="Browse practical guides and answers for common workplace IT questions."
    >
      {loading && <p role="status">Loading knowledge articles…</p>}
      <KnowledgeBaseManagement
        categories={knowledgeCategories}
        defaultCategory={selectedCategory}
        onArticleCreated={() => setRefreshKey((key) => key + 1)}
      />
      <div className="knowledge-section-heading">
        <div>
          <h2>Browse the library</h2>
          <p>Search by topic or narrow the list by category.</p>
        </div>
      </div>

      <div className="knowledge-toolbar">
        <div className="knowledge-search-wrap" ref={searchRef}>
          <label className="knowledge-search">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              role="combobox"
              aria-label="Search knowledge articles"
              aria-autocomplete="list"
              aria-expanded={suggestionsOpen && Boolean(searchTerm.trim())}
              aria-controls="knowledge-search-suggestions"
              aria-activedescendant={activeSuggestion >= 0
                ? `knowledge-search-option-${activeSuggestion}`
                : undefined}
              placeholder="Search articles, topics, or keywords..."
              value={searchTerm}
              onChange={(event) => {
                updateSearch(event.target.value);
                setSuggestionsOpen(true);
              }}
              onFocus={() => setSuggestionsOpen(true)}
              onKeyDown={handleSearchKeyDown}
            />
          </label>
          {suggestionsOpen && searchTerm.trim() && (
            <div
              className="knowledge-search-suggestions"
              id="knowledge-search-suggestions"
              role="listbox"
              aria-label="Article suggestions"
            >
              {suggestions.length ? suggestions.map((article, index) => (
                <button
                  type="button"
                  id={`knowledge-search-option-${index}`}
                  className={`knowledge-search-suggestion${activeSuggestion === index ? " selected" : ""}`}
                  key={article.slug}
                  role="option"
                  aria-selected={activeSuggestion === index}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectSuggestion(article)}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  <span>
                    <strong>{article.title}</strong>
                    <small>{article.category}</small>
                  </span>
                </button>
              )) : (
                <p className="knowledge-search-empty">No matching guides. Try another keyword.</p>
              )}
            </div>
          )}
        </div>

        <div className="knowledge-category-filter" ref={categoryRef}>
          <button
            ref={categoryTriggerRef}
            type="button"
            className="knowledge-filter"
            aria-label="Filter articles by category"
            aria-haspopup="listbox"
            aria-expanded={categoryOpen}
            aria-controls="knowledge-category-options"
            onClick={() => setCategoryOpen((open) => !open)}
            onKeyDown={(event) => {
              if (event.key === "ArrowDown") {
                event.preventDefault();
                setCategoryOpen(true);
                requestAnimationFrame(() => {
                  categoryMenuRef.current?.querySelector('[role="option"]')?.focus();
                });
              }
            }}
          >
            <span>{selectedCategory || "All categories"}</span>
            <span className="knowledge-filter-chevron" aria-hidden="true" />
          </button>
          {categoryOpen && (
            <div
              className="knowledge-filter-menu"
              id="knowledge-category-options"
              ref={categoryMenuRef}
              role="listbox"
              aria-label="Article categories"
              onKeyDown={handleCategoryMenuKeyDown}
            >
              {["", ...knowledgeCategories].map((category) => (
                <button
                  type="button"
                  key={category || "all"}
                  role="option"
                  aria-selected={selectedCategory === category}
                  className={selectedCategory === category ? "selected" : ""}
                  onClick={() => updateCategory(category)}
                >
                  <span>{category || "All categories"}</span>
                  {selectedCategory === category && <Sparkles size={14} aria-hidden="true" />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <p className="knowledge-results-count" aria-live="polite">
        Showing {visibleArticles.length} of {knowledgeArticles.length} articles
        {selectedCategory ? ` in ${selectedCategory}` : ""}
      </p>
      <div className="knowledge-article-grid">
        {visibleArticles.length ? visibleArticles.map((article) => (
          <ArticleCard
            key={article.slug}
            article={article}
            now={now}
          />
        )) : (
          <p className="knowledge-empty-state">
            <strong>No articles found</strong>
            Try a different keyword or choose another category.
          </p>
        )}
      </div>
    </KnowledgeBasePage>
  );
}

export default AllArticles;
