import { ShieldX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { useAuth } from '@/contexts/AuthContext';
import { AccountNeeded } from '@/components/DemoAccess';
import { PageHeader } from '@/components/Workspace';
import { routeFor } from '@/lib/routes';

export default function Forbidden() {
  const [path, navigate] = useLocation();
  const { user } = useAuth();
  if (user?.visitor)
    return (
      <>
        <PageHeader
          title={routeFor(path)?.label ?? 'Your account'}
          description="Part of your own workspace"
        />
        <AccountNeeded>This page works with your own account and connections, so the demo leaves it out.</AccountNeeded>
      </>
    );
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center gap-4" role="alert">
      <ShieldX
        className="h-12 w-12 text-[color:var(--warn)]"
        aria-hidden="true"
      />
      <h1 className="text-3xl font-bold">Access denied</h1>
      <p className="text-muted-foreground max-w-md">Your role can't open this area. Ask your administrator if you need it.</p>
      <Button onClick={() => navigate('/')}>Go to overview</Button>
    </div>
  );
}
