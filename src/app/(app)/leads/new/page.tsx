import { createLead } from "@/app/actions";
import { getSettings } from "@/lib/data";

export default async function NewLead() {
  const s = await getSettings();
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="h1">New lead</h1>
      <form action={createLead} className="card mt-6 space-y-4 p-6">
        <Field name="company" label="Company" required />
        <div className="grid grid-cols-2 gap-3">
          <Field name="contactName" label="Contact name" />
          <Field name="contactEmail" label="Contact email" type="email" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field name="website" label="Website" />
          <Field name="source" label="Where it came from" placeholder="Weston's network, referral" />
        </div>
        <div>
          <label className="label">What they need</label>
          <textarea name="summary" rows={4} className="input" />
        </div>
        <div>
          <label className="label">Branding on the proposal</label>
          <select name="branding" className="input" defaultValue="partner">
            <option value="partner">{s.partnerName} only</option>
            <option value="co_branded">Co-branded</option>
          </select>
        </div>
        <button className="btn">Add lead</button>
      </form>
    </div>
  );
}

function Field(props: { name: string; label: string; type?: string; required?: boolean; placeholder?: string }) {
  return (
    <div>
      <label className="label">{props.label}</label>
      <input className="input" name={props.name} type={props.type ?? "text"} required={props.required} placeholder={props.placeholder} />
    </div>
  );
}
