import { listCaseStudies } from "@/lib/data";
import { saveCaseStudy } from "@/app/actions";
import type { CaseStudy } from "@/lib/db/schema";

export default async function Library() {
  const studies = await listCaseStudies();
  return (
    <div className="space-y-8">
      <div>
        <h1 className="h1">Case studies</h1>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          The shared library. Pick the most relevant ones on each proposal. Only ready ones can go out, and only verified stats show to the client.
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {studies.map((c) => (
          <StudyForm key={c.id} c={c} />
        ))}
      </div>
      <section>
        <h2 className="h2 mb-2">Add a case study</h2>
        <div className="max-w-2xl">
          <StudyForm />
        </div>
      </section>
    </div>
  );
}

function StudyForm({ c }: { c?: CaseStudy }) {
  return (
    <form action={saveCaseStudy} className="card space-y-2 p-4">
      {c && <input type="hidden" name="id" value={c.id} />}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Title</label>
          <input name="title" defaultValue={c?.title} className="input font-medium" required />
        </div>
        <div>
          <label className="label">Client</label>
          <input name="client" defaultValue={c?.client} className="input" required />
        </div>
      </div>
      <div>
        <label className="label">Summary, as the client reads it</label>
        <textarea name="summary" defaultValue={c?.summary} rows={3} className="input" />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Image URL</label>
          <input name="imageUrl" defaultValue={c?.imageUrl} className="input" />
        </div>
        <div>
          <label className="label">Link to the work</label>
          <input name="linkUrl" defaultValue={c?.linkUrl} className="input" />
        </div>
      </div>
      <div>
        <label className="label">Stats, one per line: Label | Value | verified</label>
        <textarea
          name="stats"
          rows={2}
          defaultValue={c?.stats.map((s) => `${s.label} | ${s.value} | ${s.verified ? "verified" : "unverified"}`).join("\n")}
          className="input font-mono text-xs"
          placeholder="Raised after launch | $20M | verified"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="label">Tags, comma separated</label>
          <input name="tags" defaultValue={c?.tags.join(", ")} className="input" placeholder="deck, website, fintech" />
        </div>
        <div>
          <label className="label">Credit (internal only)</label>
          <input name="credit" defaultValue={c?.credit} className="input" placeholder="Joint, partner, studio" />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-xs">
        <select name="visibility" defaultValue={c?.visibility ?? "proposal_only"} className="input w-auto py-1 text-xs">
          <option value="proposal_only">Proposal only</option>
          <option value="public">Can be public</option>
        </select>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" name="ready" defaultChecked={c?.ready ?? false} /> Ready to show clients
        </label>
        <button className="btn btn-sm ml-auto">{c ? "Save" : "Add"}</button>
      </div>
    </form>
  );
}
