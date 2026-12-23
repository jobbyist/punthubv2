import { createFileRoute, Link } from "@tanstack/react-router";
import { useAsync } from "@/hooks/use-async";
import { RequireMember, AccountPage } from "@/components/account-gate";
import { Button } from "@/components/ui/button";
import { myFeedbackSubmissions } from "@/lib/admin-feedback.functions";
import { formatDateTime } from "@/lib/format";

export const Route = createFileRoute("/account/feedback")({
  head: () => ({
    meta: [{ title: "My Feedback | Puntr" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: MyFeedback,
});
function MyFeedback() {
  return <RequireMember>{() => <MyFeedbackContent />}</RequireMember>;
}
function MyFeedbackContent() {
  const { data, loading, failed } = useAsync(() => myFeedbackSubmissions(), []);
  return (
    <AccountPage>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-primary">Your Puntr account</p>
          <h1 className="mt-1 text-3xl font-extrabold">My feedback</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Track reports, suggestions and support requests you submitted while signed in to this
            account.
          </p>
        </div>
        <Button asChild>
          <Link to="/feedback">Send feedback</Link>
        </Button>
      </div>
      {loading && !data ? (
        <p className="mt-8 text-sm text-muted-foreground">Loading your submissions…</p>
      ) : null}
      {failed ? (
        <p role="alert" className="mt-8 text-sm text-destructive">
          We could not load your feedback history. Please try again later.
        </p>
      ) : null}
      {data && data.length === 0 ? (
        <div className="card-surface mt-8 p-6">
          <h2 className="font-bold">No submissions found</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Submissions made while signed in will appear here, along with public updates from the
            Puntr team.
          </p>
          <Button asChild className="mt-4">
            <Link to="/feedback">Share your first feedback</Link>
          </Button>
        </div>
      ) : null}
      <div className="mt-6 space-y-3">
        {data?.map((item) => (
          <article key={item.id} className="card-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-bold">{item.subject}</h2>
              <span className="rounded-full border border-border px-2.5 py-1 text-xs font-semibold capitalize">
                {item.status.replaceAll("_", " ")}
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {item.category.replaceAll("_", " ")} · Submitted {formatDateTime(item.createdAt)} ·
              Priority {item.priority}
            </p>
            {item.message && <p className="mt-3 whitespace-pre-wrap text-sm">{item.message}</p>}
            {item.updates.length > 0 && (
              <div className="mt-4 border-t border-border pt-4">
                <h3 className="text-xs font-bold text-muted-foreground">Updates from Puntr</h3>
                <ol className="mt-3 space-y-3">
                  {item.updates.map((u) => (
                    <li key={u.id} className="border-l-2 border-primary/30 pl-3">
                      <p className="text-xs text-muted-foreground">
                        {u.eventType.replaceAll("_", " ")} · {formatDateTime(u.createdAt)}
                      </p>
                      <p className="mt-1 text-sm">{u.publicMessage}</p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </article>
        ))}
      </div>
      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        Only submissions made while signed in to this account are shown. Anonymous submissions
        cannot be linked to your account automatically. For help with one of those, contact{" "}
        <a className="text-primary underline" href="mailto:support@puntr.co.za">
          Puntr Support
        </a>
        .
      </p>
    </AccountPage>
  );
}
