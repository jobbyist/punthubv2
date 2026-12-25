import { createFileRoute } from "@tanstack/react-router";
import { RequireMember, AccountPage } from "@/components/account-gate";
import { ResponsiblePlayControls } from "@/components/responsible-play-controls";
export const Route = createFileRoute("/account/responsible-play")({
  head: () => ({
    meta: [
      { title: "Responsible Play Controls | Puntr" },
      { name: "robots", content: "noindex,nofollow" },
    ],
  }),
  component: () => (
    <RequireMember>
      {() => (
        <AccountPage>
          <h1 className="mb-5 text-3xl font-bold">Responsible Play</h1>
          <ResponsiblePlayControls />
        </AccountPage>
      )}
    </RequireMember>
  ),
});
