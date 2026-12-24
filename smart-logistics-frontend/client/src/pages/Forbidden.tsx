import { ShieldX } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';

export default function Forbidden() {
  const [, navigate] = useLocation();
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
