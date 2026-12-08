import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import AuthLayout from "../AuthLayout";
import { apiClient, getApiErrorMessage } from "../../../api/client";
import "../AuthForms.css";
import "./ForgotPass.css";
import { getAuthRole } from "../authRole";

function ForgotPass() {
  const [searchParams] = useSearchParams();
  const role = getAuthRole(searchParams.get("role"));
  const roleQuery = `?role=${role}`;
  const [notice, setNotice] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email").toString().trim();
    setIsSubmitting(true);
    setNotice("");
    try {
      await apiClient.post("/auth/forgot-password/", { email });
      sessionStorage.setItem("lux-password-reset-email", email);
      setNotice("If the account exists, a verification code has been sent to its email.");
    } catch (error) {
      console.error("Could not send password recovery code.", error);
      setNotice(getApiErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      pageClassName="auth-forgot-page"
      theme={role}
      eyebrow="Account recovery"
      title="Forgot your password?"
      description="Enter your work email and we’ll help you get back into your account."
    >
      <form className="auth-form" onSubmit={handleSubmit}>
        <label className="auth-field">
          Work email
          <input
            className="auth-input"
            type="email"
            name="email"
            autoComplete="email"
            placeholder="you@company.com"
            required
            onChange={() => setNotice("")}
          />
        </label>

        {notice && <p className="auth-message" role="status">{notice}</p>}

        <button className="auth-submit" type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Sending…" : "Send reset code"}
          <ArrowRight size={16} aria-hidden="true" />
        </button>
        <Link className="forgot-back-link" to={`/sign-in${roleQuery}`}>
          <ArrowLeft size={15} aria-hidden="true" /> Back to sign in
        </Link>
        <p className="auth-form-footer">
          Have a verification code? <Link className="auth-link" to={`/otp${roleQuery}`}>Enter it here</Link>
        </p>
      </form>
    </AuthLayout>
  );
}

export default ForgotPass;
