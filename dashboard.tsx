import { createFileRoute, redirect } from "@tanstack/react-router";

/** Хянах самбар одоо нүүр хуудас ("/"). Хуучин хаяг, хавчуурга, суулгасан аппын холбоос ажилласаар байна. */
export const Route = createFileRoute("/dashboard")({
  beforeLoad: () => {
    throw redirect({ to: "/", replace: true });
  },
});
