import { useState } from "react";
import { CalendarDays, ChevronDown, Clock3, Sparkles } from "lucide-react";
import "./KnowledgeBasePage.css";

function KnowledgeBasePage({
  variant,
  eyebrow,
  title,
  description,
  articles = [],
  error = "",
  children
}) {
  return (
    <section className={`knowledge-page knowledge-page-${variant}`}>
      <header className="knowledge-hero">
        <div className="knowledge-hero-icon" aria-hidden="true">
          <Sparkles size={25} />
        </div>
        <div>
          <span className="knowledge-eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        <div className="knowledge-hero-count">
          <strong>{articles.length}</strong>
          <span>helpful guides</span>
        </div>
      </header>

      {error && <p className="knowledge-data-error" role="alert">{error}</p>}
      {children}
    </section>
  );
}

function formatRelativeUpdateDate(updatedAt, now) {
  const [year, month, day] = updatedAt.split("-").map(Number);
  const updatedDay = Date.UTC(year, month - 1, day);
  const currentDate = new Date(now);
  const today = Date.UTC(
    currentDate.getFullYear(),
    currentDate.getMonth(),
    currentDate.getDate()
  );
  const daysSinceUpdate = Math.floor((today - updatedDay) / 86_400_000);
  const relativeTime = new Intl.RelativeTimeFormat("en", { numeric: "auto" });

  if (daysSinceUpdate < 7) return relativeTime.format(-daysSinceUpdate, "day");
  if (daysSinceUpdate < 30) return relativeTime.format(-Math.floor(daysSinceUpdate / 7), "week");
  if (daysSinceUpdate < 365) return relativeTime.format(-Math.floor(daysSinceUpdate / 30), "month");
  return relativeTime.format(-Math.floor(daysSinceUpdate / 365), "year");
}

function ArticleCard({ article, now }) {
  const [expanded, setExpanded] = useState(false);
  const prerequisites = article.prerequisites || [
    "Have your work account and the affected service or device available.",
    "Keep any error message and when the issue began nearby."
  ];
  const supportNote = article.supportNote ||
    "If these steps do not resolve the issue, contact the Service Desk and include the steps you tried, the exact error, and when it occurred.";
  const articleText = [
    article.summary,
    ...prerequisites,
    ...article.content,
    supportNote
  ].join(" ");
  const readTime = Math.max(
    1,
    Math.ceil(articleText.trim().split(/\s+/).length / 200)
  );
  const updatedDate = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(`${article.updatedAt}T00:00:00`));

  const relativeUpdatedDate = formatRelativeUpdateDate(article.updatedAt, now);

  return (
    <article className="knowledge-article-card">
      <div className="knowledge-article-topline">
        <span className="knowledge-category-pill">{article.category}</span>
      </div>
      <h2>{article.title}</h2>
      <p className="knowledge-article-summary">{article.summary}</p>
      <div className="knowledge-article-meta">
        <time dateTime={article.updatedAt} title={`Last editorial update: ${updatedDate}`}>
          <CalendarDays size={14} /> Updated {relativeUpdatedDate}
        </time>
        <span><Clock3 size={14} /> {readTime} min read</span>
      </div>
      <div className="knowledge-tags">
        {article.tags.map((tag) => <span key={tag}>{tag}</span>)}
      </div>
      <button
        type="button"
        className="knowledge-read-button"
        aria-expanded={expanded}
        onClick={() => setExpanded((isExpanded) => !isExpanded)}
      >
        {expanded ? "Close guide" : "Read guide"}
        <ChevronDown className={expanded ? "knowledge-chevron expanded" : "knowledge-chevron"} size={16} />
      </button>
      {expanded && (
        <div className="knowledge-article-content">
          <div className="knowledge-guide-intro">
            <Sparkles size={16} aria-hidden="true" />
            <span>Field guide <span aria-hidden="true">·</span> {article.category}</span>
          </div>
          <p className="knowledge-guide-summary">{article.summary}</p>
          <section className="knowledge-guide-section">
            <h3>Before you begin</h3>
            <ul>
              {prerequisites.map((prerequisite) => <li key={prerequisite}>{prerequisite}</li>)}
            </ul>
          </section>
          <section className="knowledge-guide-section">
            <h3>Step-by-step guide</h3>
            <ol>
              {article.content.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </section>
          <aside className="knowledge-guide-support">
            <strong>Need more help?</strong>
            <p>{supportNote}</p>
          </aside>
          <p className="knowledge-article-author">Maintained by {article.author} · Reviewed {updatedDate}</p>
        </div>
      )}
    </article>
  );
}

export { ArticleCard, KnowledgeBasePage };
