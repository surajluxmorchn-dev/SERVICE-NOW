import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  ChartColumn,
  Eye,
  EyeOff,
  KeyRound,
  ShieldCheck,
  Ticket,
} from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { getAuthRole } from "../authRole";
import { apiClient, getApiErrorMessage } from "../../../api/client";
import { saveAuthSession } from "../../../api/session";
import { preloadRoute } from "../../../utils/routePreloader";
import { triggerAuthFieldGlow } from "../authFieldGlow";
import SignInBackground from "./SignInBackground";
import "./SignIn.css";
import "../AuthFieldEffects.css";

const roles = ["admin", "management", "employee"];
const roleContent = {
  admin: {
    label: "Admin",
    Icon: ShieldCheck,
    eyebrow: "ADMINISTRATOR ACCESS",
    heading: "Admin sign-in",
    description: "Manage platform access, configuration, and service operations.",
    storyKicker: "CONTROL · GOVERNANCE · OPERATIONS",
    action: "Enter Admin Console",
  },
  management: {
    label: "Management",
    Icon: ChartColumn,
    eyebrow: "MANAGEMENT ACCESS",
    heading: "Management sign-in",
    description: "Monitor teams, reports, and service performance.",
    storyKicker: "INSIGHT · PEOPLE · PERFORMANCE",
    action: "Open Management Workspace",
  },
  employee: {
    label: "Employee",
    Icon: Ticket,
    eyebrow: "EMPLOYEE ACCESS",
    heading: "Employee sign-in",
    description: "Access support, requests, and your workplace tools.",
    storyKicker: "SUPPORT · REQUESTS · WORKFLOW",
    action: "Sign in to Service Desk",
  },
};

const welcomeMessages = {
  admin: [
    { emoji: "👋", heading: "Welcome back, Admin!", description: "Your command center is ready for today's priorities." },
    { emoji: "🛡️", heading: "Good to see you, Admin.", description: "Keep access, configuration, and operations in sync." },
    { emoji: "⚙️", heading: "Your workspace is ready.", description: "Pick up where you left off across platform operations." },
    { emoji: "✨", heading: "Ready to lead the way?", description: "Your service environment is standing by." },
    { emoji: "🔐", heading: "Welcome to your console.", description: "Review access and keep your organization secure." },
    { emoji: "🚀", heading: "Let's make today run smoothly.", description: "Your admin workspace is ready when you are." },
    { emoji: "📊", heading: "A clear view starts here.", description: "See operational priorities at a glance." },
    { emoji: "🌟", heading: "Great to have you back.", description: "Your governance tools are ready for action." },
    { emoji: "🧭", heading: "Your next move starts here.", description: "Navigate your service environment with confidence." },
    { emoji: "🎯", heading: "Welcome to the control room.", description: "Focus on what matters across your platform." },
  ],
  management: [
    { emoji: "👋", heading: "Welcome back, Management.", description: "Your team and service insights are ready." },
    { emoji: "📈", heading: "Let's turn data into action.", description: "Review performance and find the next opportunity." },
    { emoji: "🤝", heading: "Good to have you here.", description: "Bring people, priorities, and service trends into view." },
    { emoji: "💡", heading: "Your next insight is waiting.", description: "Explore the signals shaping team performance." },
    { emoji: "⚡", heading: "Ready for a productive day?", description: "Operational snapshots are ready to review." },
    { emoji: "🧭", heading: "Lead with a clearer view.", description: "Your reports help guide what comes next." },
    { emoji: "🏆", heading: "Celebrate progress together.", description: "Check the latest team and service outcomes." },
    { emoji: "🌤️", heading: "Make room for good ideas.", description: "Use today's trends to set a clear direction." },
    { emoji: "🚀", heading: "Let's move work forward.", description: "Your management workspace is ready." },
    { emoji: "🎯", heading: "Find your next focus.", description: "See what needs attention and where teams are thriving." },
  ],
  employee: [
    { emoji: "👋", heading: "Welcome back.", description: "Your support and workplace tools are ready." },
    { emoji: "🎫", heading: "What can we help with today?", description: "Check requests or start a new support journey." },
    { emoji: "✨", heading: "Good to see you.", description: "Pick up your workday right where you left it." },
    { emoji: "🌱", heading: "A fresh start, made simple.", description: "Your service desk is ready to help." },
    { emoji: "☕", heading: "Take a breath, then get going.", description: "Support and requests are only a step away." },
    { emoji: "💬", heading: "We're here when you need us.", description: "Find help, follow tickets, and keep moving." },
    { emoji: "🚀", heading: "Let's get your day moving.", description: "Your workplace tools are ready." },
    { emoji: "🌈", heading: "One less thing to worry about.", description: "Stay on top of support and requests here." },
    { emoji: "🧩", heading: "Need a hand?", description: "Your tools and service requests are ready." },
    { emoji: "🌟", heading: "Make today a little easier.", description: "Connect with workplace support from here." },
  ],
};

function createWelcomeMessageSet() {
  return Object.fromEntries(roles.map((role) => {
    const messages = [...welcomeMessages[role]];
    for (let index = messages.length - 1; index > 0; index -= 1) {
      const swapIndex = Math.floor(Math.random() * (index + 1));
      [messages[index], messages[swapIndex]] = [messages[swapIndex], messages[index]];
    }

    return [role, messages.slice(0, role === "management" ? 2 : 1)];
  }));
}

function SignIn() {
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [activeRole, setActiveRole] = useState(() =>
    getAuthRole(searchParams.get("role"))
  );
  const [initialRememberedEmail] = useState(() => {
    try {
      return window.localStorage.getItem(
        `lux-service-now-remembered-email:${activeRole}`
      ) || "";
    } catch (error) {
      console.error("Could not load the remembered sign-in email.", error);
      return null;
    }
  });
  const [showPassword, setShowPassword] = useState(false);
  const [password, setPassword] = useState("");
  const [revealedCharacterIndex, setRevealedCharacterIndex] = useState(-1);
  const revealTimer = useRef(null);
  const [email, setEmail] = useState(
    (initialRememberedEmail || "").toLowerCase()
  );
  const [rememberMe, setRememberMe] = useState(Boolean(initialRememberedEmail));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notice, setNotice] = useState(() => {
    if (typeof location.state?.signupNotice === "string") {
      return location.state.signupNotice;
    }
    return initialRememberedEmail === null
      ? "Remember Me is unavailable in this browser."
      : "";
  });
  const [welcomeMessageSet] = useState(createWelcomeMessageSet);
  const activeRoleIndex = roles.indexOf(activeRole);
  const content = roleContent[activeRole];
  const RoleIcon = content.Icon;
  const activeWelcomeMessages = welcomeMessageSet[activeRole];

  useEffect(() => () => {
    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
  }, []);

  const selectRole = (role) => {
    if (role === activeRole) return;

    try {
      const savedEmail = window.localStorage.getItem(
        `lux-service-now-remembered-email:${role}`
      ) || "";
      setEmail(savedEmail.toLowerCase());
      setRememberMe(Boolean(savedEmail));
      setNotice("");
    } catch (error) {
      console.error("Could not load the remembered sign-in email.", error);
      setEmail("");
      setRememberMe(false);
      setNotice("Remember Me is unavailable in this browser.");
    }
    setPassword("");
    setRevealedCharacterIndex(-1);
    setShowPassword(false);
    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    setActiveRole(role);
  };

  const updateRememberedEmail = (value, shouldRemember) => {
    try {
      const storageKey = `lux-service-now-remembered-email:${activeRole}`;
      const normalizedEmail = value.trim().toLowerCase();
      if (shouldRemember && normalizedEmail) {
        window.localStorage.setItem(storageKey, normalizedEmail);
      } else {
        window.localStorage.removeItem(storageKey);
      }
      return true;
    } catch (error) {
      console.error("Could not update the remembered sign-in email.", error);
      setNotice("Remember Me could not be saved in this browser. Your password is never stored.");
      return false;
    }
  };

  const renderWelcomeStory = (message, side) => (
    <section
      className={`signin-story signin-story-${side}`}
      key={`${activeRole}-${side}-${message.heading}`}
      aria-live={side === "right" && activeRole === "management" ? "off" : "polite"}
    >
      <span className="signin-story-icon"><RoleIcon size={29} /></span>
      <span className="signin-story-kicker">{content.storyKicker}</span>
      <h2><span className="signin-story-emoji" aria-hidden="true">{message.emoji}</span>{message.heading}</h2>
      <p>{message.description}</p>
      <div className="signin-story-foot">
        <span className="signin-status-dot" />
        <span>One secure sign-in for your workday</span>
      </div>
    </section>
  );

  const handleRoleKeyDown = (event) => {
    const direction = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!direction) return;

    event.preventDefault();
    const nextIndex = (activeRoleIndex + direction + roles.length) % roles.length;
    const nextRole = roles[nextIndex];
    selectRole(nextRole);
    document.getElementById(`signin-role-${nextRole}`)?.focus();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!updateRememberedEmail(email, rememberMe)) return;
    preloadRoute(`/${activeRole}`);
    setIsSubmitting(true);
    setNotice("");

    try {
      const response = await apiClient.post("/auth/sign-in/", {
        email: email.trim().toLowerCase(),
        password,
        role: activeRole
      });
      saveAuthSession(response.data.data);
      navigate(`/${activeRole}`);
    } catch (error) {
      console.error("Could not sign in.", error);
      setNotice(getApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePasswordChange = (event) => {
    const nextValue = event.target.value;
    const caretPosition = event.target.selectionStart ?? nextValue.length;
    const isAdding = nextValue.length >= password.length && nextValue !== password;

    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    if (isAdding) {
      setRevealedCharacterIndex(Array.from(nextValue.slice(0, caretPosition)).length - 1);
      revealTimer.current = window.setTimeout(() => setRevealedCharacterIndex(-1), 500);
    } else {
      setRevealedCharacterIndex(-1);
    }

    setPassword(nextValue);
    setNotice("");
  };

  const maskedPassword = Array.from(password)
    .map((character, index) => index === revealedCharacterIndex ? character : "•")
    .join("");

  return (
    <main
      className={`role-signin-page theme-${activeRole}`}
      onInputCapture={triggerAuthFieldGlow}
    >
      <SignInBackground />

      <div className="signin-shell">
        <header className="signin-topbar">
          <div className="signin-brand">
            <span className="signin-brand-mark"><RoleIcon size={21} /></span>
            <span className="signin-brand-copy">
              <strong>Lux Service Now</strong>
              <small>SECURE WORKSPACE</small>
            </span>
          </div>

        </header>

        <div className={`signin-content signin-layout-${activeRole}`}>
          {activeRole === "management"
            ? renderWelcomeStory(activeWelcomeMessages[0], "left")
            : renderWelcomeStory(activeWelcomeMessages[0], activeRole === "admin" ? "right" : "left")}

          <section
            className={`signin-panel is-${activeRole}`}
          >
            <div className="signin-panel-glass" aria-hidden="true">
              <span className={`signin-panel-tint signin-tint-admin${activeRole === "admin" ? " is-active" : ""}`} />
              <span className={`signin-panel-tint signin-tint-management${activeRole === "management" ? " is-active" : ""}`} />
              <span className={`signin-panel-tint signin-tint-employee${activeRole === "employee" ? " is-active" : ""}`} />
            </div>

            <div className="signin-role-selector" role="tablist" aria-label="Choose sign-in role">
              <span
                className={`signin-role-indicator is-${activeRole}`}
                style={{ "--role-index": activeRoleIndex }}
                aria-hidden="true"
              />
              {roles.map((role) => (
                <button
                  type="button"
                  role="tab"
                  id={`signin-role-${role}`}
                  aria-selected={activeRole === role}
                  aria-controls="signin-role-panel"
                  tabIndex={activeRole === role ? 0 : -1}
                  key={role}
                  onClick={() => selectRole(role)}
                  onKeyDown={handleRoleKeyDown}
                >
                  {roleContent[role].label}
                </button>
              ))}
            </div>

            <div
              className="signin-panel-content"
              id="signin-role-panel"
              role="tabpanel"
              aria-labelledby={`signin-role-${activeRole}`}
            >
              <div className="signin-security-label">
                <span><KeyRound size={14} /> SECURE SIGN-IN</span>
                <span className="signin-lock-label"><ShieldCheck size={14} /> Protected</span>
              </div>

              <header className="signin-panel-heading" key={`${activeRole}-heading`}>
                <span>{content.eyebrow}</span>
                <h1>{content.heading}</h1>
                <p>{content.description}</p>
              </header>

              <form className="signin-form" onSubmit={handleSubmit}>
                <label className="signin-field">
                  Email address or Admin ID
                  <input
                    type="text"
                    name="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    placeholder="you@company.com or username"
                    value={email}
                    required
                    onChange={(event) => {
                      const nextEmail = event.target.value.toLowerCase();
                      setEmail(nextEmail);
                      setNotice("");
                      if (rememberMe) updateRememberedEmail(nextEmail, true);
                    }}
                  />
                </label>

                <label className="signin-field">
                  Password
                  <span className="signin-password-wrap">
                    <input
                      className={!showPassword && password ? "signin-password-masked" : ""}
                      type={showPassword ? "text" : "password"}
                      name="password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      required
                      onChange={handlePasswordChange}
                    />
                    {!showPassword && password && (
                      <span className="signin-password-preview" aria-hidden="true">
                        {maskedPassword}
                      </span>
                    )}
                    <button
                      className="signin-password-toggle"
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      onClick={() => setShowPassword((visible) => !visible)}
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </span>
                </label>

                <div className="signin-form-options">
                  <label className="signin-remember">
                    <input
                      type="checkbox"
                      name="remember"
                      checked={rememberMe}
                      onChange={(event) => {
                        const checked = event.target.checked;
                        setRememberMe(checked);
                        setNotice("");
                        updateRememberedEmail(email, checked);
                      }}
                    />
                    <span>Remember me</span>
                  </label>
                  <Link to={`/forgot-password?role=${activeRole}`}>Forgot password?</Link>
                </div>

                {notice && <p className="signin-notice" role="status">{notice}</p>}

                <button className="signin-submit" type="submit" disabled={isSubmitting}>
                  <span className={`signin-submit-surface signin-submit-admin${activeRole === "admin" ? " is-active" : ""}`} />
                  <span className={`signin-submit-surface signin-submit-management${activeRole === "management" ? " is-active" : ""}`} />
                  <span className={`signin-submit-surface signin-submit-employee${activeRole === "employee" ? " is-active" : ""}`} />
                  <span className="signin-submit-content">
                    {isSubmitting ? "Signing in…" : content.action}
                    <ArrowRight size={17} />
                  </span>
                </button>

                <p className="signin-signup-link">
                  New to Lux Service Now? <Link to={`/sign-up/${activeRole}`}>Create an account</Link>
                </p>
              </form>

              <p className="signin-privacy-note">
                <ShieldCheck size={14} /> Your information stays protected.
              </p>
            </div>
          </section>

          {activeRole === "management" && renderWelcomeStory(activeWelcomeMessages[1], "right")}
        </div>

        <footer className="signin-footer">
          <span>© 2026 Lux Service Now</span>
        </footer>
      </div>
    </main>
  );
}

export default SignIn;
