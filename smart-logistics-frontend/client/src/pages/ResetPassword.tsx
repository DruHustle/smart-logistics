import { Button } from "@/components/ui/button";
import { EntrySplit } from "@/components/Opening";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Eye, EyeOff } from "lucide-react";
import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/contexts/AuthContext";
import {
  captureResetToken,
  forgetResetToken,
  PASSWORD_GUIDANCE,
} from "@/lib/recovery";
import { toast } from "sonner";
import { useLocation } from "wouter";

export default function ResetPassword() {
  const { resetPassword } = useAuth();
  const [, navigate] = useLocation();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [token, setToken] = useState(captureResetToken);
  const linkVersion = useRef(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const receive = () => {
      linkVersion.current++;
      setToken(captureResetToken());
      setSuccess(false);
      setError("");
      setPassword("");
      setConfirmPassword("");
      setIsLoading(false);
    };
    window.addEventListener("imsop:recovery-link", receive);
    return () => window.removeEventListener("imsop:recovery-link", receive);
  }, []);
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!token) {
      toast.error("Invalid reset token");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (password.length < 12 || password.length > 128) {
      setError(PASSWORD_GUIDANCE);
      return;
    }

    const submittedVersion = linkVersion.current;
    setError("");
    setIsLoading(true);

    try {
      const result = await resetPassword(token, password);
      if (submittedVersion !== linkVersion.current) return;
      if (result.success) {
        forgetResetToken();
        setSuccess(true);
      } else {
        setError(
          result.error || "Could not reset your password. You can retry."
        );
      }
    } catch (error) {
      if (submittedVersion !== linkVersion.current) return;
      setError(
        "Could not reach the server. Your link is retained here; retry."
      );
    } finally {
      if (submittedVersion === linkVersion.current) setIsLoading(false);
    }
  };

  if (!token)
    return (
      <EntrySplit>
        <h1>Invalid link</h1>
        <p>
          Reopen the link from your email, or request a new link. Recovery links
          are removed from the address bar and are not retained after reload.
        </p>
        <div className="entry-actions">
          <Button
            className="entry-submit"
            onClick={() => navigate("/forgot-password")}
          >
            Request new link
          </Button>
          <Button
            variant="ghost"
            className="entry-submit"
            onClick={() => navigate("/login")}
          >
            Back to sign in
          </Button>
        </div>
      </EntrySplit>
    );

  if (success)
    return (
      <EntrySplit>
        <h1>Password reset</h1>
        <p role="status">
          Your password has been reset. Sign in with your new password.
        </p>
        <Button className="entry-submit" onClick={() => navigate("/")}>
          Sign in
        </Button>
      </EntrySplit>
    );

  return (
    <EntrySplit>
      <h1>Reset Password</h1>
      <p id="password-policy">{PASSWORD_GUIDANCE}</p>
      {error && (
        <p role="alert" className="entry-notice">
          {error}
        </p>
      )}
      <form onSubmit={handleSubmit}>
        <div className="entry-field">
          <Label htmlFor="password">New Password</Label>
          <div className="relative">
            <Lock className="entry-field-icon" aria-hidden="true" />
            <Input
              id="password"
              type={showPassword ? "text" : "password"}
              placeholder="Enter new password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="h-12 pl-10 pr-12"
              required
              minLength={12}
              maxLength={128}
              autoComplete="new-password"
              aria-describedby="password-policy"
            />
            <button
              type="button"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword(!showPassword)}
              className="entry-reveal"
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </div>
        <div className="entry-field">
          <Label htmlFor="confirmPassword">Confirm Password</Label>
          <div className="relative">
            <Lock className="entry-field-icon" aria-hidden="true" />
            <Input
              id="confirmPassword"
              autoComplete="new-password"
              type={showPassword ? "text" : "password"}
              placeholder="Confirm new password"
              value={confirmPassword}
              onChange={e => setConfirmPassword(e.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <Button type="submit" disabled={isLoading} className="entry-submit">
          {isLoading ? "Resetting..." : "Reset Password"}
        </Button>
      </form>
      <Button
        variant="ghost"
        className="entry-submit"
        onClick={() => navigate("/login")}
      >
        Back to sign in
      </Button>
    </EntrySplit>
  );
}
