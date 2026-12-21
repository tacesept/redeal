import { redirect } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { Field, PageHeading } from "@/components/ui";
import { requireViewer } from "@/lib/permissions";
import { saveProfile } from "./actions";

export default async function Profile() {
  const viewer = await requireViewer();
  if (viewer.role === "ADMIN") redirect("/admin");
  if (viewer.role === "SELLER") redirect("/seller");
  return (
    <div className="max-w-xl">
      <PageHeading title="My profile" />
      <section className="panel">
        <ActionForm action={saveProfile} label="Save profile">
          <Field label="Full name">
            <input
              name="name"
              autoComplete="name"
              defaultValue={viewer.name}
              minLength={2}
              maxLength={100}
              required
            />
          </Field>
          <Field label="Email">
            <input value={viewer.email} type="email" readOnly />
          </Field>
        </ActionForm>
      </section>
    </div>
  );
}
