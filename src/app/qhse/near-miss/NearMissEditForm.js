"use client";

import { useEffect, useMemo, useState } from "react";

// Options must match the enums in src/lib/mongodb/models/qhse-near-miss/NearMiss.js
const POSITION_OPTIONS = ["Mooring Master - POAC", "Management", "Third Party", "Other"];
const TYPE_OPTIONS = [
  "Near Miss",
  "Collision",
  "Fatality",
  "Injury",
  "Pollution",
  "Contact Damage",
  "Best Practice",
];
const AREA_OPTIONS = [
  "Main Deck",
  "Bridge",
  "Offshore",
  "Support Craft",
  "Manifold Area",
  "Mobilization & Demobilization",
  "Transportation",
  "Cargo Control Room",
  "Underway / Anchoring",
  "Other",
];

const REQUIRED_FIELDS = {
  JobRefNo: "Job Ref",
  VesselName: "Vessel Name",
  timeOfIncident: "Date",
  NameOfObserver: "Name of Observer",
  PositionOfObserver: "Position",
  email: "Email",
  TypeOfReporting: "Type of Reporting",
  AreaOfNearMiss: "Area of Near Miss",
  Description: "Description",
  ImmediateCause: "Immediate Cause",
  RootCause: "Root Cause",
  CorrectiveAction: "Corrective Action",
};

// Date → "YYYY-MM-DDTHH:mm" in the user's local time (for <input type="datetime-local">)
function toLocalInput(value) {
  if (!value) return "";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function toFormValues(report) {
  return {
    JobRefNo: report?.JobRefNo || "",
    VesselName: report?.VesselName || "",
    timeOfIncident: toLocalInput(report?.timeOfIncident),
    NameOfObserver: report?.NameOfObserver || "",
    PositionOfObserver: report?.PositionOfObserver || "",
    email: report?.email || "",
    TypeOfReporting: report?.TypeOfReporting || "",
    AreaOfNearMiss: report?.AreaOfNearMiss || "",
    Description: report?.Description || "",
    ImmediateCause: report?.ImmediateCause || "",
    RootCause: report?.RootCause || "",
    CorrectiveAction: report?.CorrectiveAction || "",
    remarksByReviewer: report?.remarksByReviewer || "",
  };
}

// Keeps an existing value that is no longer in the option list selectable
function withCurrent(options, current) {
  return current && !options.includes(current) ? [current, ...options] : options;
}

const labelClass = "text-[10px] uppercase tracking-wider text-slate-400 block";
const inputClass =
  "w-full text-sm text-slate-100 bg-black/20 border border-white/15 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500 focus:border-sky-500 [&_option]:bg-gray-800";
const textareaClass = `${inputClass} min-h-[80px] resize-y leading-relaxed`;

export default function NearMissEditForm({ report, onSaved, onCancel, onDirtyChange }) {
  const initial = useMemo(() => toFormValues(report), [report]);
  const [values, setValues] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const dirty = useMemo(
    () => Object.keys(initial).some((k) => (values[k] || "").trim() !== (initial[k] || "").trim()),
    [values, initial]
  );

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const set = (field) => (e) => setValues((prev) => ({ ...prev, [field]: e.target.value }));

  const handleCancel = () => {
    if (dirty && !confirm("Discard your changes to this report?")) return;
    onCancel();
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError("");

    const missing = Object.entries(REQUIRED_FIELDS)
      .filter(([field]) => !(values[field] || "").trim())
      .map(([, label]) => label);
    if (missing.length > 0) {
      setError(`Please fill in: ${missing.join(", ")}.`);
      return;
    }
    const when = new Date(values.timeOfIncident);
    if (Number.isNaN(when.getTime())) {
      setError("Please enter a valid date and time.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) {
      setError("Please enter a valid email address.");
      return;
    }
    if (!dirty) {
      onCancel();
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/near-miss-form/${report._id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, timeOfIncident: when.toISOString() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Could not save the report. Please try again.");
      onDirtyChange?.(false);
      onSaved(data.data);
    } catch (err) {
      setError(err.message || "Could not save the report. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-4">
      {error && (
        <p className="text-sm rounded-lg px-3 py-2 border text-red-200 bg-red-950/40 border-red-500/40">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="space-y-1">
          <span className={labelClass}>Serial No.</span>
          <div className="text-sm font-semibold text-white font-mono py-2">{report?.serialNumber || "—"}</div>
        </div>
        <div className="space-y-1">
          <span className={labelClass}>Form Code</span>
          <div className="text-sm font-semibold text-white font-mono py-2">{report?.formCode || "—"}</div>
        </div>
        <label className="space-y-1">
          <span className={labelClass}>Date *</span>
          <input type="datetime-local" value={values.timeOfIncident} onChange={set("timeOfIncident")} className={inputClass} />
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Name of Observer *</span>
          <input type="text" value={values.NameOfObserver} onChange={set("NameOfObserver")} className={inputClass} />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <label className="space-y-1">
          <span className={labelClass}>Position *</span>
          <select value={values.PositionOfObserver} onChange={set("PositionOfObserver")} className={inputClass}>
            <option value="">Select</option>
            {withCurrent(POSITION_OPTIONS, values.PositionOfObserver).map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Job Ref *</span>
          <input type="text" value={values.JobRefNo} onChange={set("JobRefNo")} className={inputClass} />
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Vessel Name *</span>
          <input type="text" value={values.VesselName} onChange={set("VesselName")} className={inputClass} />
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Email *</span>
          <input type="email" value={values.email} onChange={set("email")} className={inputClass} />
        </label>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <label className="space-y-1">
          <span className={labelClass}>Type of Reporting *</span>
          <select value={values.TypeOfReporting} onChange={set("TypeOfReporting")} className={inputClass}>
            <option value="">Select</option>
            {withCurrent(TYPE_OPTIONS, values.TypeOfReporting).map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
        <label className="space-y-1">
          <span className={labelClass}>Area of Near Miss *</span>
          <select value={values.AreaOfNearMiss} onChange={set("AreaOfNearMiss")} className={inputClass}>
            <option value="">Select</option>
            {withCurrent(AREA_OPTIONS, values.AreaOfNearMiss).map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="border-t border-white/10 pt-4 space-y-4">
        <label className="space-y-1 block">
          <span className={labelClass}>Description *</span>
          <textarea value={values.Description} onChange={set("Description")} className={textareaClass} rows={3} />
        </label>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <label className="space-y-1 block">
            <span className={labelClass}>Immediate Cause *</span>
            <textarea value={values.ImmediateCause} onChange={set("ImmediateCause")} className={textareaClass} rows={3} />
          </label>
          <label className="space-y-1 block">
            <span className={labelClass}>Root Cause *</span>
            <textarea value={values.RootCause} onChange={set("RootCause")} className={textareaClass} rows={3} />
          </label>
        </div>
        <label className="space-y-1 block">
          <span className={labelClass}>Corrective Action *</span>
          <textarea value={values.CorrectiveAction} onChange={set("CorrectiveAction")} className={textareaClass} rows={3} />
        </label>
        <label className="space-y-1 block">
          <span className={labelClass}>Remarks by Reviewer</span>
          <textarea value={values.remarksByReviewer} onChange={set("remarksByReviewer")} className={textareaClass} rows={3} placeholder="Enter remarks..." />
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
        <p className="text-[11px] text-slate-400">
          Saving does not change the review status. Only a QHSE approver can mark a report as Reviewed.
        </p>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleCancel}
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-sm font-medium transition disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving || !dirty}
            className="px-6 py-2.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-sm font-semibold uppercase tracking-wider transition disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>
    </form>
  );
}
