import Link from "next/link";
import { createCustomerAction } from "../actions";

export const dynamic = "force-dynamic";

export default function NewCustomerPage() {
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">Add customer</h1>
      <form action={createCustomerAction} className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
        <Field label="Name" name="name" required placeholder="Jane Homeowner" />
        <Field label="Email" name="email" type="email" placeholder="jane@example.com" />
        <Field label="Phone" name="phone" placeholder="+1 555 0100" />
        <Field label="Address" name="address" placeholder="12 Oak Street" />
        <div>
          <label className="mb-1 block text-sm font-medium">Notes</label>
          <textarea
            name="notes"
            rows={3}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="submit"
            className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-slate-100 dark:text-slate-900"
          >
            Save customer
          </button>
          <Link href="/customers" className="rounded-lg border border-slate-300 px-4 py-2 text-sm dark:border-slate-700">
            Cancel
          </Link>
        </div>
      </form>
    </div>
  );
}

function Field({
  label,
  name,
  type = "text",
  required,
  placeholder,
}: {
  label: string;
  name: string;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-sm font-medium">{label}</label>
      <input
        name={name}
        type={type}
        required={required}
        placeholder={placeholder}
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
      />
    </div>
  );
}
