import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import AuthLayout from "../AuthLayout";
import "../AuthForms.css";
import "./OTP.css";
import { getAuthRole } from "../authRole";
import { apiClient, getApiErrorMessage } from "../../../api/client";

function OTP() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const role = getAuthRole(searchParams.get("role"));
  const roleQuery = `?role=${role}`;
  const [email, setEmail] = useState(() => {
    try {
      return sessionStorage.getItem("lux-password-reset-email") || "";
    } catch (error) {
      console.error("Could not load the password reset email.", error);
      return "";
    }
  });
  const [code, setCode] = useState("");
  const [notice, setNotice] = useState("");
  const [recoveryToken, setRecoveryToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setIsSubmitting(true);
    setNotice("");
    try {
      if (!recoveryToken) {
        const response = await apiClient.post("/auth/otp/verify/", { email, code });
        setRecoveryToken(response.data.data.recoveryToken);
        setNotice("Code verified. Choose a new password.");
        return;
      }

      if (password !== confirmPassword) {
        setNotice("The passwords do not match.");
        return;
      }

      await apiClient.post("/auth/forgot-password/reset/", {
        email,
        recoveryToken,
        password,
        confirmPassword
      });
      sessionStorage.removeItem("lux-password-reset-email");
      setNotice("Password reset successfully. Redirecting to sign in…");
      window.setTimeout(() => navigate(`/sign-in${roleQuery}`), 900);
    } catch (error) {
      console.error("Could not complete password recovery.", error);
      setNotice(getApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      pageClassName="auth-otp-page"
      theme={role}
      eyebrow="Identity verification"
      title="Enter your verification code"
      description="Use the six-digit one-time code provided by your organization."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field">
          Work email
          <input
            className="auth-input"
            type="email"
            value={email}
            autoComplete="email"
            required
            onChange={(event) => {
              setEmail(event.target.value);
              setRecoveryToken("");
              setNotice("");
            }}
          />
        </label>
        {!recoveryToken && (
        <label className="auth-field">
          6-digit code
          <input
            className="auth-input otp-code-input"
            type="text"
            name="otp"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            placeholder="000000"
            value={code}
            aria-describedby="otp-code-hint"
            required
            onChange={(event) => {
              setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
              setNotice("");
            }}
          />
        </label>
        )}
        {recoveryToken && (
          <>
            <label className="auth-field">
              New password
              <input
                className="auth-input"
                type="password"
                autoComplete="new-password"
                value={password}
                minLength={8}
                maxLength={24}
                required
                onChange={(event) => setPassword(event.target.value)}
              />
            </label>
            <label className="auth-field">
              Confirm new password
              <input
                className="auth-input"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                minLength={8}
                maxLength={24}
                required
                onChange={(event) => setConfirmPassword(event.target.value)}
              />
            </label>
          </>
        )}
        {!recoveryToken && <p className="otp-code-hint" id="otp-code-hint">Enter all six digits to continue.</p>}

        {notice && <p className="auth-message" role="status">{notice}</p>}

        <button className="auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Please wait…" : recoveryToken ? "Reset password" : "Verify code"}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <Link className="forgot-back-link" to={`/forgot-password${roleQuery}`}>
          <ArrowLeft size={15} aria-hidden="true" /> Back to account recovery
        </Link>
      </form>
    </AuthLayout>
  );
}

export default OTP;
