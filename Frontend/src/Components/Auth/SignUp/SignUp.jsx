import { useEffect, useRef, useState } from "react";
import { ArrowRight, Eye, EyeOff } from "lucide-react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import AuthLayout from "../AuthLayout";
import { apiClient, getApiErrorMessage } from "../../../api/client";
import "../AuthForms.css";
import "./SignUp.css";

const namePattern = String.raw`[A-Za-zÀ-ÖØ-öø-ÿ]+(?:[ '\-’][A-Za-zÀ-ÖØ-öø-ÿ]+)*`;
const passwordPattern = String.raw`(?=.*[A-Z])(?=.*[0-9])(?=.*[^A-Za-z0-9\s]).{8,24}`;

function getPasswordStrength(value) {
  if (!value) return 0;
  const checks = [
    value.length >= 8,
    value.length >= 12,
    /\p{Lu}/u.test(value),
    /\p{N}/u.test(value),
    /[^\p{L}\p{N}\s]/u.test(value),
  ];
  return checks.filter(Boolean).length;
}

const signupRoles = {
  admin: {
    label: "Admin",
    eyebrow: "ADMINISTRATOR REGISTRATION",
    title: "Create an Admin account",
    description: "Set up administrator access for service configuration and platform operations."
  },
  management: {
    label: "Management",
    eyebrow: "MANAGEMENT REGISTRATION",
    title: "Create a Management account",
    description: "Set up management access for team insights, reports, and service performance."
  },
  employee: {
    label: "Employee",
    eyebrow: "EMPLOYEE REGISTRATION",
    title: "Create an Employee account",
    description: "Set up your work account to access support, requests, and workplace tools."
  }
};

function PasswordField({ label, name, value, onValueChange, hint, fullWidth = false, showStrength = false }) {
  const [isVisible, setIsVisible] = useState(false);
  const [revealedCharacterIndex, setRevealedCharacterIndex] = useState(-1);
  const revealTimer = useRef(null);

  useEffect(() => () => {
    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
  }, []);

  const handleChange = (event) => {
    const nextValue = event.target.value;
    const isAdding = nextValue.length >= value.length && nextValue !== value;
    const caretPosition = event.target.selectionStart ?? nextValue.length;

    if (revealTimer.current !== null) window.clearTimeout(revealTimer.current);
    if (isAdding) {
      const characterIndex = Array.from(nextValue.slice(0, caretPosition)).length - 1;
      setRevealedCharacterIndex(characterIndex);
      revealTimer.current = window.setTimeout(() => {
        setRevealedCharacterIndex(-1);
      }, 500);
    } else {
      setRevealedCharacterIndex(-1);
    }

    onValueChange(nextValue);
  };

  const maskedValue = Array.from(value)
    .map((character, index) => index === revealedCharacterIndex ? character : "•")
    .join("");
  const strength = showStrength ? getPasswordStrength(value) : 0;
  const strengthLabel = ["", "Very weak", "Weak", "Fair", "Good", "Strong"][strength];

  return (
    <div className={`auth-field${fullWidth ? " signup-field-wide" : ""}`}>
      <label htmlFor={`signup-${name}`}>{label}</label>
      <span className="auth-input-wrap signup-password-wrap">
        <input
          id={`signup-${name}`}
          className={`auth-input auth-password-input${value && !isVisible ? " signup-password-masked" : ""}`}
          type={isVisible ? "text" : "password"}
          name={name}
          autoComplete="new-password"
          minLength={8}
          maxLength={24}
          pattern={passwordPattern}
          title="Use 8–24 characters, including an uppercase letter, a number, and a symbol."
          placeholder="8–24 characters"
          value={value}
          required
          onChange={handleChange}
        />
        {!isVisible && value && (
          <span className="signup-password-preview" aria-hidden="true">
            {maskedValue}
          </span>
        )}
        <button
          className="auth-password-toggle"
          type="button"
          aria-label={isVisible ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`}
          aria-pressed={isVisible}
          onClick={() => setIsVisible((visible) => !visible)}
        >
          {isVisible
            ? <EyeOff size={17} aria-hidden="true" />
            : <Eye size={17} aria-hidden="true" />}
        </button>
      </span>
      {hint && <span className="signup-password-hint">{hint}</span>}
      {showStrength && (
        <div className="signup-password-strength" aria-live="polite">
          <div
            className="signup-password-strength-track"
            role="meter"
            aria-label="Password strength"
            aria-valuemin={0}
            aria-valuemax={5}
            aria-valuenow={strength}
            aria-valuetext={strengthLabel || "No password entered"}
          >
            {Array.from({ length: 5 }, (_, index) => (
              <span
                className={index < strength ? `is-active strength-${strength}` : ""}
                key={index}
              />
            ))}
          </div>
          <span>{strengthLabel || "Password strength"}</span>
        </div>
      )}
    </div>
  );
}

function SignUp() {
  const { role: roleParam } = useParams();
  const navigate = useNavigate();
  const role = roleParam?.toLowerCase();
  const roleDetails = signupRoles[role];
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [email, setEmail] = useState("");
  const [departmentCode, setDepartmentCode] = useState("");
  const [branchCode, setBranchCode] = useState("");
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [message, setMessage] = useState("");
  const [messageIsError, setMessageIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const employeeId = `LUX-${departmentCode}-${branchCode}-${employeeNumber}`;

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (password !== confirmPassword) {
      setMessageIsError(true);
      setMessage("The passwords do not match. Check both fields and try again.");
      return;
    }

    setMessageIsError(false);
    setIsSubmitting(true);
    setMessage("");
    const formData = new FormData(event.currentTarget);

    try {
      const response = await apiClient.post("/auth/sign-up/", {
        firstName: formData.get("firstName"),
        lastName: formData.get("lastName"),
        email: email.trim().toLowerCase(),
        password,
        confirmPassword,
        role,
        ...(role === "employee" ? { employeeId } : {})
      });
      const assignedRole = response.data?.data?.assignedRole || "employee";
      navigate(`/sign-in?role=${encodeURIComponent(assignedRole)}`, {
        replace: true,
        state: {
          signupNotice: `Account created with ${assignedRole} access. You can now sign in.`
        }
      });
    } catch (error) {
      console.error("Could not create the account.", error);
      setMessageIsError(true);
      setMessage(getApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const clearMessage = () => {
    setMessage("");
    setMessageIsError(false);
  };

  if (!roleDetails) return <Navigate to="/sign-in" replace />;

  return (
    <AuthLayout
      pageClassName={`auth-signup-page auth-signup-${role}`}
      theme={role}
      eyebrow={roleDetails.eyebrow}
      title={roleDetails.title}
      description={roleDetails.description}
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <input type="hidden" name="role" value={role} />
        <div className="signup-field-grid">
          <label className="auth-field">
            First name
            <input
              className="auth-input"
              type="text"
              name="firstName"
              autoComplete="given-name"
              placeholder="First name"
              maxLength={80}
              pattern={namePattern}
              title="Use letters, with spaces, apostrophes, or hyphens only between name parts."
              required
              onChange={clearMessage}
            />
          </label>
          <label className="auth-field">
            Last name
            <input
              className="auth-input"
              type="text"
              name="lastName"
              autoComplete="family-name"
              placeholder="Last name or initial"
              maxLength={80}
              pattern={namePattern}
              title="Enter a last name or a single-letter initial; separators must be between name parts."
              required
              onChange={clearMessage}
            />
          </label>
          {role === "employee" && (
            <div className="auth-field signup-field-wide">
              <span id="signup-employee-id-label">Employee ID</span>
              <div
                className="signup-employee-id"
                role="group"
                aria-labelledby="signup-employee-id-label"
              >
                <span className="signup-employee-id-prefix" aria-hidden="true">LUX-</span>
                <input
                  className="signup-employee-id-department"
                  type="text"
                  name="employeeDepartment"
                  autoComplete="off"
                  autoCapitalize="characters"
                  aria-label="Employee ID department code"
                  placeholder="SD"
                  maxLength={6}
                  pattern="[A-Z]{2,6}"
                  title="Enter a 2–6 letter department code."
                  value={departmentCode}
                  required
                  onChange={(event) => {
                    setDepartmentCode(event.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6));
                    clearMessage();
                  }}
                />
                <span className="signup-employee-id-separator" aria-hidden="true">-</span>
                <select
                  name="employeeBranch"
                  aria-label="Employee ID branch"
                  value={branchCode}
                  required
                  onChange={(event) => {
                    setBranchCode(event.target.value);
                    clearMessage();
                  }}
                >
                  <option value="">Branch</option>
                  <option value="CHN">Chennai (CHN)</option>
                  <option value="BNG">Bangalore (BNG)</option>
                  <option value="HYD">Hyderabad (HYD)</option>
                </select>
                <span className="signup-employee-id-separator" aria-hidden="true">-</span>
                <input
                  className="signup-employee-id-number"
                  type="text"
                  name="employeeNumber"
                  autoComplete="off"
                  inputMode="numeric"
                  aria-label="Employee ID three-digit number"
                  placeholder="000"
                  maxLength={3}
                  pattern="[0-9]{3}"
                  title="Enter exactly three digits."
                  value={employeeNumber}
                  required
                  onChange={(event) => {
                    setEmployeeNumber(event.target.value.replace(/[^0-9]/g, "").slice(0, 3));
                    clearMessage();
                  }}
                />
              </div>
              <span className="signup-employee-id-hint">Example: LUX-SD-CHN-001</span>
            </div>
          )}
          <label className="auth-field signup-field-wide">
            Email
            <input
              className="auth-input"
              type="email"
              name="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="you@company.com"
              maxLength={254}
              value={email}
              required
              onChange={(event) => {
                setEmail(event.target.value.toLowerCase());
                clearMessage();
              }}
            />
          </label>
          <PasswordField
            label="Password"
            name="password"
            value={password}
            fullWidth
            showStrength
            hint="8–24 characters, including an uppercase letter, a number, and a symbol."
            onValueChange={(value) => {
              setPassword(value);
              clearMessage();
            }}
          />
          <PasswordField
            label="Confirm password"
            name="confirmPassword"
            value={confirmPassword}
            fullWidth
            onValueChange={(value) => {
              setConfirmPassword(value);
              clearMessage();
            }}
          />
        </div>

        {message && (
          <p className={`auth-message${messageIsError ? " auth-message-error" : ""}`} role={messageIsError ? "alert" : "status"}>
            {message}
          </p>
        )}

        <button className="auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Creating account…" : `Create ${roleDetails.label} account`}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <p className="auth-form-footer">
          Already have an account? <Link className="auth-link" to={`/sign-in?role=${role}`}>Sign in</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export default SignUp;
