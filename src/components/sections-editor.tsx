"use client";

import { useState } from "react";
import type { ProposalSection, TimelineStep } from "@/lib/db/schema";

export function SectionsEditor({ initial, initialTimeline }: { initial: ProposalSection[]; initialTimeline: TimelineStep[] }) {
  const [sections, setSections] = useState(initial);
  const [timeline, setTimeline] = useState(initialTimeline);
  const total = timeline.reduce((a, t) => a + (Number(t.weeks) || 0), 0);

  return (
    <div className="space-y-5">
      <input type="hidden" name="sections" value={JSON.stringify(sections)} />
      <input type="hidden" name="timeline" value={JSON.stringify(timeline)} />
      <div className="space-y-3">
        {sections.map((s, i) => (
          <div key={i} className="rounded-lg border border-line p-3">
            <div className="flex gap-2">
              <input
                className="input font-medium"
                value={s.heading}
                placeholder="Heading"
                onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, heading: e.target.value } : x)))}
              />
              <button type="button" className="btn-ghost btn-sm" onClick={() => i > 0 && setSections(swap(sections, i, i - 1))} aria-label="Move up">
                Up
              </button>
              <button type="button" className="btn-ghost btn-sm" onClick={() => setSections(sections.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
            <textarea
              className="input mt-2"
              rows={4}
              value={s.body}
              placeholder="Plain words. Short paragraphs. A blank line starts a new paragraph."
              onChange={(e) => setSections(sections.map((x, j) => (j === i ? { ...x, body: e.target.value } : x)))}
            />
          </div>
        ))}
        <button type="button" className="btn-ghost btn-sm" onClick={() => setSections([...sections, { heading: "", body: "" }])}>
          Add section
        </button>
      </div>

      <div>
        <p className="label">Timeline ({total} week{total === 1 ? "" : "s"})</p>
        <div className="space-y-2">
          {timeline.map((t, i) => (
            <div key={i} className="flex gap-2">
              <input
                className="input"
                value={t.label}
                placeholder="Phase, e.g. Creative direction"
                onChange={(e) => setTimeline(timeline.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
              />
              <input
                className="input w-24"
                type="number"
                min={0}
                step={0.5}
                value={t.weeks}
                onChange={(e) => setTimeline(timeline.map((x, j) => (j === i ? { ...x, weeks: Number(e.target.value) } : x)))}
              />
              <button type="button" className="btn-ghost btn-sm" onClick={() => setTimeline(timeline.filter((_, j) => j !== i))}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="btn-ghost btn-sm" onClick={() => setTimeline([...timeline, { label: "", weeks: 1 }])}>
            Add phase
          </button>
        </div>
      </div>
    </div>
  );
}

function swap<T>(arr: T[], a: number, b: number) {
  const c = [...arr];
  [c[a], c[b]] = [c[b], c[a]];
  return c;
}
