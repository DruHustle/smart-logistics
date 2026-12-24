import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/Workspace";
export default function NotFound() {
  const [, navigate] = useLocation();
  return (
    <>
      <PageHeader
        title="Page not found"
        description="The link may be old or mistyped."
      />
      <Button onClick={() => navigate("/")}>Go to overview</Button>
    </>
  );
}
