import { ShieldCheck, Sparkles } from "lucide-react";
import { triggerAuthFieldGlow } from "./authFieldGlow";
import "./AuthLayout.css";
import "./AuthFieldEffects.css";

function AuthLayout({
  pageClassName,
  theme = "employee",
  eyebrow,
  title,
  description,
  children
}) {
  return (
    <main
      className={`auth-page theme-${theme} ${pageClassName}`}
      onInputCapture={triggerAuthFieldGlow}
    >
      <div className="auth-starlight" aria-hidden="true">
        <span className="auth-asteroid auth-asteroid-one" />
        <span className="auth-asteroid auth-asteroid-two" />
        <span className="auth-asteroid auth-asteroid-three" />
        <span className="auth-asteroid auth-asteroid-four" />
        <span className="auth-asteroid auth-asteroid-five" />
      </div>
      <section className="auth-card">
        <aside className="auth-brand-panel" aria-label="Lux Service Now">
          <div className="auth-brand">
            <span className="auth-brand-mark"><ShieldCheck size={23} /></span>
            <span>Lux Service Now</span>
          </div>
          <div className="auth-brand-copy">
            <span className="auth-brand-kicker">SERVICE, SIMPLIFIED</span>
            <h2>Support that keeps your work moving.</h2>
            <p>One place for your service desk, requests, and workplace support.</p>
          </div>
          <div className="auth-brand-art" aria-hidden="true">
            <span className="auth-art-orbit auth-art-orbit-one" />
            <span className="auth-art-orbit auth-art-orbit-two" />
            <span className="auth-art-glow" />
            <Sparkles className="auth-art-sparkle auth-art-sparkle-one" size={20} />
            <Sparkles className="auth-art-sparkle auth-art-sparkle-two" size={13} />
            <span className="auth-art-center"><ShieldCheck size={48} /></span>
          </div>
          <p className="auth-brand-footnote">A calmer way to get help.</p>
        </aside>

        <section className="auth-form-panel">
          <div className="auth-mobile-brand">
            <span className="auth-brand-mark"><ShieldCheck size={21} /></span>
            <span>Lux Service Now</span>
          </div>
          <header className="auth-heading">
            <span className="auth-eyebrow">{eyebrow}</span>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          {children}
          <p className="auth-privacy-note">
            <ShieldCheck size={14} aria-hidden="true" />
            Your information stays protected.
          </p>
        </section>
      </section>
    </main>
  );
}

export default AuthLayout;
