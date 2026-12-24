import { Button } from "@/components/ui/button";
import { EntrySplit } from "@/components/Opening";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Mail, ArrowLeft } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useLocation } from "wouter";
import { hostedWorkspace, identityRecovery } from "@/lib/portal-account";

export default function ForgotPassword() {
  const { requestPasswordReset } = useAuth();
  const [, navigate] = useLocation();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await requestPasswordReset(email);
      if (result.success) {
        setEmailSent(true);
      } else {
        toast.error(result.error || "Failed to send reset email");
      }
    } catch (error) {
      toast.error("An error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const back = (
    <Button
      variant="ghost"
      className="entry-submit"
      onClick={() => navigate("/login")}
    >
      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
      Back to sign in
    </Button>
  );

  if (hostedWorkspace)
    return (
      <EntrySplit>
        <h1>Reset your password</h1>
        <p>
          At the sign-in screen, choose Forgot password to reset your password
          securely.
        </p>
        <div className="entry-actions">
          <Button asChild className="entry-submit">
            <a href={identityRecovery}>Open sign-in</a>
          </Button>
          {back}
        </div>
      </EntrySplit>
    );

  if (emailSent)
    return (
      <EntrySplit>
        <h1>Check your email</h1>
        <p role="status" className="break-words">
          If an eligible account exists for {email}, a reset link has been
          requested. Delivery may take a few minutes.
        </p>
        <p>
          A request does not confirm email delivery. Check spam, then retry if
          no link arrives. Demo accounts do not receive recovery emails.
        </p>
        <div className="entry-actions">
          <Button
            variant="outline"
            className="entry-submit"
            onClick={() => setEmailSent(false)}
          >
            Try another email
          </Button>
          {back}
        </div>
      </EntrySplit>
    );

  return (
    <EntrySplit>
      <h1>Forgot your password?</h1>
      <p>Enter your email address and we'll send you a reset link.</p>
      <form onSubmit={handleSubmit}>
        <div className="entry-field">
          <Label htmlFor="email">Email address</Label>
          <div className="relative">
            <Mail className="entry-field-icon" aria-hidden="true" />
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <Button type="submit" disabled={isLoading} className="entry-submit">
          {isLoading ? "Sending..." : "Send reset link"}
        </Button>
      </form>
      {back}
    </EntrySplit>
  );
}
