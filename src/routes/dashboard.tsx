import { createFileRoute, redirect } from "@tanstack/react-router";

/** /dashboard → "/" (хянах самбар): хавчуурга, суулгасан аппын холбоосыг дэмжих чиглүүлэлт. */
export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
