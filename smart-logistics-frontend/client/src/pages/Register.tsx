import { Button } from "@/components/ui/button";
import { EntrySplit } from "@/components/Opening";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Lock, Mail, User, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { useLocation, Link } from "wouter";
import {
  hostedWorkspace,
  identityRegistration,
  rememberRegistration,
} from "@/lib/portal-account";

export default function Register() {
  const { register } = useAuth();
  const [, navigate] = useLocation();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      const result = await register(email, password, name);
      if (result.success) {
        toast.success("Registration successful! You can now log in.");
        navigate("/login");
      } else {
        toast.error(result.error || "Registration failed");
      }
    } catch (error) {
      toast.error("Network error. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  if (hostedWorkspace)
    return (
      <EntrySplit>
        <h1>Get on board with Onesa Logistics</h1>
        <p>Three steps to your team's workspace.</p>
        <ol className="entry-steps">
          <li>Create your Onesa account, or use the one you already have.</li>
          <li>Tell your Onesa Logistics administrator the email you used.</li>
          <li>
            Sign in again once they add you. You can explore sample data while
            you wait.
          </li>
        </ol>
        <div className="entry-actions">
          <Button asChild className="entry-submit">
            <a href={identityRegistration("user")} onClick={rememberRegistration}>
              Sign up
            </a>
          </Button>
          <Button asChild variant="outline" className="entry-submit">
            <a
              href={identityRegistration("admin")}
              onClick={rememberRegistration}
            >
              Request administrator access
            </a>
          </Button>
          <Button asChild variant="ghost" className="entry-submit">
            <Link href="/login">Back to sign in</Link>
          </Button>
        </div>
      </EntrySplit>
    );

  return (
    <EntrySplit>
      <h1>Create an Account</h1>
      <form onSubmit={handleRegister}>
        <div className="entry-field">
          <Label htmlFor="name">Full name</Label>
          <div className="relative">
            <User className="entry-field-icon" aria-hidden="true" />
            <Input
              id="name"
              autoComplete="name"
              type="text"
              placeholder="Enter your full name"
              value={name}
              onChange={e => setName(e.target.value)}
              className="h-12 pl-10"
              required
            />
          </div>
        </div>
        <div className="entry-field">
          <Label htmlFor="email">Email</Label>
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
        <div className="entry-field">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Lock className="entry-field-icon" aria-hidden="true" />
            <Input
              id="password"
              minLength={12}
              maxLength={128}
              aria-describedby="password-policy"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="h-12 pl-10 pr-12"
              required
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
          <p id="password-policy">Use 12–128 characters for your password.</p>
        </div>
        <Button type="submit" disabled={isLoading} className="entry-submit">
          {isLoading ? "Creating account..." : "Sign up"}
        </Button>
      </form>
      <p className="entry-alternative">
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </EntrySplit>
  );
}
