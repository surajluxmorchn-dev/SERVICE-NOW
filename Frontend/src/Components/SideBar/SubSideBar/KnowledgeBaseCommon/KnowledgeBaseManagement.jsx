import { useState } from "react";
import { createPortal } from "react-dom";
import { Plus, X } from "lucide-react";
import { apiClient, getApiErrorMessage } from "../../../../api/client";
import { useProfile } from "../../../../hooks/useProfile";
import "./KnowledgeBaseManagement.css";

const emptyArticle = {
  title: "",
  summary: "",
  category: "",
  author: "",
  tags: "",
  prerequisites: "",
  content: "",
};

function splitLines(value) {
  return value.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function KnowledgeBaseManagement({
  categories = [],
  onArticleCreated,
  defaultCategory = "",
}) {
  const { role } = useProfile();
  const canManage = role === "Admin" || role === "Management";
  const [isOpen, setIsOpen] = useState(false);
  const [article, setArticle] = useState(emptyArticle);
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!canManage) return null;

  const closeForm = () => {
    if (!isSubmitting) setIsOpen(false);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const content = splitLines(article.content);
    if (!article.title.trim() || !article.summary.trim() || !article.category.trim()) {
      setMessageIsError(true);
      setMessage("Enter a title, summary, and category.");
      return;
    }
    if (!content.length) {
      setMessageIsError(true);
      setMessage("Add at least one step to the article.");
      return;
    }

    setIsSubmitting(true);
    setMessage("");
    try {
      const payload = {
        title: article.title.trim(),
        summary: article.summary.trim(),
        category: article.category.trim(),
        tags: article.tags.split(",").map((tag) => tag.trim()).filter(Boolean),
        prerequisites: splitLines(article.prerequisites),
        content,
      };
      if (article.author.trim()) payload.author = article.author.trim();

      const response = await apiClient.post("/knowledge/", payload);
      setArticle(emptyArticle);
      setIsOpen(false);
      setMessageIsError(false);
      setMessage(`Published “${response.data.data.title}”.`);
      onArticleCreated();
    } catch (error) {
      console.error("Could not publish knowledge article.", error);
      setMessageIsError(true);
      setMessage(getApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="knowledge-management-actions">
      <button
        type="button"
        className="knowledge-add-article-button"
        onClick={() => {
          setArticle({ ...emptyArticle, category: defaultCategory });
          setMessage("");
          setIsOpen(true);
        }}
      >
        <Plus size={16} aria-hidden="true" />
        Add article
      </button>
      {message && (
        <p
          className={`knowledge-management-message${messageIsError ? " is-error" : ""}`}
          role={messageIsError ? "alert" : "status"}
        >
          {message}
        </p>
      )}
      {isOpen && createPortal(
        <div
          className="knowledge-editor-backdrop"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) closeForm();
          }}
        >
          <section
            className="knowledge-editor-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="knowledge-editor-title"
          >
            <header className="knowledge-editor-header">
              <div>
                <span>KNOWLEDGE BASE</span>
                <h2 id="knowledge-editor-title">Publish an article</h2>
              </div>
              <button
                type="button"
                aria-label="Close article form"
                disabled={isSubmitting}
                onClick={closeForm}
              >
                <X size={19} aria-hidden="true" />
              </button>
            </header>
            <form className="knowledge-editor-form" onSubmit={handleSubmit}>
              <label>
                Title
                <input
                  autoFocus
                  required
                  maxLength={180}
                  value={article.title}
                  onChange={(event) => setArticle((current) => ({ ...current, title: event.target.value }))}
                />
              </label>
              <label>
                Summary
                <textarea
                  required
                  rows={2}
                  maxLength={500}
                  value={article.summary}
                  onChange={(event) => setArticle((current) => ({ ...current, summary: event.target.value }))}
                />
              </label>
              <div className="knowledge-editor-row">
                <label>
                  Category
                  <input
                    required
                    maxLength={80}
                    list="knowledge-article-categories"
                    placeholder="Choose or enter a new category"
                    value={article.category}
                    onChange={(event) => setArticle((current) => ({ ...current, category: event.target.value }))}
                  />
                  <datalist id="knowledge-article-categories">
                    {categories.map((category) => (
                      <option key={category} value={category} />
                    ))}
                  </datalist>
                  <small>A new category is added when you publish this article.</small>
                </label>
                <label>
                  Author
                  <input
                    maxLength={120}
                    placeholder="IT Service Desk"
                    value={article.author}
                    onChange={(event) => setArticle((current) => ({ ...current, author: event.target.value }))}
                  />
                </label>
              </div>
              <label>
                Tags
                <input
                  placeholder="Separate tags with commas"
                  value={article.tags}
                  onChange={(event) => setArticle((current) => ({ ...current, tags: event.target.value }))}
                />
              </label>
              <label>
                Prerequisites
                <textarea
                  rows={2}
                  placeholder="One prerequisite per line (optional)"
                  value={article.prerequisites}
                  onChange={(event) => setArticle((current) => ({ ...current, prerequisites: event.target.value }))}
                />
              </label>
              <label>
                Article steps
                <textarea
                  required
                  rows={5}
                  placeholder="Enter one step per line"
                  value={article.content}
                  onChange={(event) => setArticle((current) => ({ ...current, content: event.target.value }))}
                />
              </label>
              {message && (
                <p className="knowledge-management-message is-error" role="alert">
                  {message}
                </p>
              )}
              <div className="knowledge-editor-actions">
                <button type="button" disabled={isSubmitting} onClick={closeForm}>
                  Cancel
                </button>
                <button type="submit" disabled={isSubmitting}>
                  {isSubmitting ? "Publishing…" : "Publish article"}
                </button>
              </div>
            </form>
          </section>
        </div>,
        document.body
      )}
    </div>
  );
}

export default KnowledgeBaseManagement;
