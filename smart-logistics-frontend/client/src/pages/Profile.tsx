import { hostedWorkspace, portalSecurity } from "@/lib/portal-account";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/DataContext";
import {
  User,
  Shield,
  Key,
  LogOut,
  Eye,
  EyeOff,
  ExternalLink,
} from "lucide-react";
import { PageHeader } from "@/components/Workspace";
import { useState } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export default function Profile() {
  const { user, logout, updateProfile, changePassword } = useAuth();
  const { demoIdentity } = useData();
  const [isUploading, setIsUploading] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [name, setName] = useState(user?.name || "");
  const [isUpdatingName, setIsUpdatingName] = useState(false);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !demoIdentity) return;
    if (file.size > 512000) {
      toast.error("Choose an image smaller than 500 KB.");
      return;
    }

    setIsUploading(true);
    // Convert to base64 for localStorage storage
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      const result = await updateProfile({ avatar: base64 });
      if (result.success) {
        toast.success("Avatar updated successfully");
      } else {
        toast.error(result.error || "Failed to update avatar");
      }
      setIsUploading(false);
    };
    reader.onerror = () => {
      setIsUploading(false);
      toast.error("The image could not be read.");
    };
    reader.readAsDataURL(file);
  };

  const handleNameUpdate = async () => {
    if (name === user?.name) return;
    setIsUpdatingName(true);
    const result = await updateProfile({ name });
    if (result.success) {
      toast.success("Name updated successfully");
    } else {
      toast.error(result.error || "Failed to update name");
    }
    setIsUpdatingName(false);
  };

  const handlePasswordChange = async () => {
    if (newPassword !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }
    if (newPassword.length < 12 || newPassword.length > 128) {
      toast.error(`Password must be 12–128 characters`);
      return;
    }

    setIsChangingPassword(true);
    const result = await changePassword(currentPassword, newPassword);
    if (result.success) {
      if (demoIdentity)
        toast.info(
          "Demo password flow validated. Demo credentials remain unchanged."
        );
      else toast.success("Password changed successfully");
      setIsPasswordDialogOpen(false);
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } else {
      toast.error(result.error || "Failed to change password");
    }
    setIsChangingPassword(false);
  };

  const handleLogout = () => {
    logout();
  };

  const getInitials = (name: string | null | undefined) => {
    if (!name) return "U";
    return name
      .split(" ")
      .map(n => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        eyebrow="Account"
        title="Profile"
        description="Your name, sign-in and session for Onesa Logistics."
      />

      <div className="grid gap-6">
        {/* Profile Overview */}
        <Card className="glass border-border">
          <CardHeader>
            <div className="flex items-center gap-2">
              <User className="w-5 h-5 text-primary" aria-hidden="true" />
              <CardTitle>Your details</CardTitle>
            </div>
            <CardDescription>
              Your name appears on shipment updates and review history.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-col md:flex-row gap-8 items-start">
              {/* Avatar Section */}
              <div className="flex flex-col items-center gap-4">
                <div className="relative group">
                  <Avatar className="w-24 h-24 border-2 border-primary/20">
                    <AvatarImage src={user?.avatar || undefined} />
                    <AvatarFallback className="bg-primary/10 text-primary text-2xl font-display">
                      {getInitials(user?.name)}
                    </AvatarFallback>
                  </Avatar>
                </div>
                {demoIdentity && (
                  <>
                    <label
                      htmlFor="avatar-upload"
                      className="text-xs font-medium text-primary"
                    >
                      Demo profile image (max 500 KB)
                    </label>
                    <input
                      id="avatar-upload"
                      type="file"
                      accept="image/*"
                      aria-label="Demo profile image"
                      className="text-xs max-w-[180px]"
                      onChange={handleAvatarUpload}
                      disabled={isUploading}
                    />
                    <p className="text-xs text-muted-foreground max-w-[180px]">
                      {isUploading
                        ? "Reading image…"
                        : "Stored only in the demo session."}
                    </p>
                  </>
                )}
              </div>

              {/* Info Section */}
              <div className="flex-1 space-y-4 w-full">
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Full name</Label>
                    <div className="flex gap-2">
                      <Input
                        id="name"
                        value={name}
                        onChange={e => setName(e.target.value)}
                        className="bg-muted border-border"
                      />
                      {name !== user?.name && (
                        <Button
                          onClick={handleNameUpdate}
                          disabled={isUpdatingName}
                          size="sm"
                        >
                          {isUpdatingName ? "Saving…" : "Save"}
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      value={user?.email || ""}
                      readOnly
                      className="bg-muted border-border"
                    />
                  </div>
                </div>
                <dl className="profile-facts">
                  <div>
                    <dt>Role</dt>
                    <dd className="capitalize">{user?.role || "user"}</dd>
                  </div>
                  <div>
                    <dt>Data</dt>
                    <dd>{demoIdentity ? "Sample data only" : "Your workspace"}</dd>
                  </div>
                </dl>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Security Settings */}
        <Card className="glass border-border">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-primary" aria-hidden="true" />
              <CardTitle>Sign-in and security</CardTitle>
            </div>
            <CardDescription>
              {hostedWorkspace && !demoIdentity
                ? "Your Onesa account signs you in to every Onesa product. Change your password and two-step sign-in there."
                : "Change the password for this account."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-base font-medium flex items-center gap-2">
                  <Key className="w-4 h-4" aria-hidden="true" />
                  {hostedWorkspace && !demoIdentity
                    ? "Password and two-step sign-in"
                    : "Password"}
                </p>
                <p className="text-sm text-muted-foreground">
                  {hostedWorkspace && !demoIdentity
                    ? "Managed in your Onesa account."
                    : "Use 12 to 128 characters."}
                </p>
              </div>
              {hostedWorkspace && !demoIdentity ? (
                <Button asChild variant="outline">
                  <a href={portalSecurity}>
                    Manage Onesa account
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                </Button>
              ) : (
                <Dialog
                  open={isPasswordDialogOpen}
                  onOpenChange={setIsPasswordDialogOpen}
                >
                  <DialogTrigger asChild>
                    <Button
                      variant="outline"
                      className="border-border hover:bg-muted"
                    >
                      Change password
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="glass border-border">
                    <DialogHeader>
                      <DialogTitle>Change password</DialogTitle>
                      <DialogDescription>
                        {demoIdentity
                          ? "Validate the demo flow; published demo credentials remain fixed."
                          : "Enter your current password and choose a new password (12–128 characters)."}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 pt-4">
                      <div className="space-y-2">
                        <Label htmlFor="current-password">
                          Current password
                        </Label>
                        <div className="relative">
                          <Input
                            id="current-password"
                            type={showPasswords ? "text" : "password"}
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                            className="bg-muted border-border pr-10"
                          />
                          <button
                            type="button"
                            aria-label={
                              showPasswords
                                ? "Hide passwords"
                                : "Show passwords"
                            }
                            onClick={() => setShowPasswords(!showPasswords)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showPasswords ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="new-password">New password</Label>
                        <Input
                          id="new-password"
                          type={showPasswords ? "text" : "password"}
                          value={newPassword}
                          onChange={e => setNewPassword(e.target.value)}
                          className="bg-muted border-border"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="confirm-password">
                          Confirm new password
                        </Label>
                        <Input
                          id="confirm-password"
                          type={showPasswords ? "text" : "password"}
                          value={confirmPassword}
                          onChange={e => setConfirmPassword(e.target.value)}
                          className="bg-muted border-border"
                        />
                      </div>
                      <Button
                        onClick={handlePasswordChange}
                        disabled={isChangingPassword}
                        className="w-full"
                      >
                        {isChangingPassword ? "Changing…" : "Change password"}
                      </Button>
                    </div>
                  </DialogContent>
                </Dialog>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Danger Zone */}
        <Card className="glass border-border">
          <CardHeader>
            <div className="flex items-center gap-2">
              <LogOut className="w-5 h-5 text-primary" aria-hidden="true" />
              <CardTitle>Session</CardTitle>
            </div>
            <CardDescription>
              Sign out on shared or public computers when you finish.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" onClick={handleLogout}>
              <LogOut className="w-4 h-4" aria-hidden="true" />
              Sign out
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
