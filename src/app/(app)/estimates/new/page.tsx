import { requireAccountView, listCustomersView } from "@/lib/api/server";
import { NewEstimateForm } from "@/components/NewEstimateForm";

export const dynamic = "force-dynamic";

export default async function NewEstimatePage() {
  const account = await requireAccountView();
  const customers = await listCustomersView(account.id);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">New estimate</h1>
      <NewEstimateForm
        accountId={account.id}
        customers={customers.map((c) => ({ id: c.id, name: c.name }))}
      />
    </div>
  );
}
