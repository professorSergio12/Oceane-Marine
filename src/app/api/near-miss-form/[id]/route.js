import { NextResponse } from "next/server";
import { connectDB } from "@/lib/config/connection";
import NearMiss from "@/lib/mongodb/models/qhse-near-miss/NearMiss";
import { notifyEdit, notifyDelete } from "@/lib/notifications/moduleNotify";
import { requireQhseSession } from "@/lib/auth/qhseGuard";
import { getNextRevisionNumber } from "@/lib/utils/qhse-revision";

// Fields a QHSE editor may change. Status (Under Review / Reviewed) is left to the approver.
const EDITABLE_TEXT_FIELDS = [
  "JobRefNo",
  "VesselName",
  "NameOfObserver",
  "PositionOfObserver",
  "email",
  "TypeOfReporting",
  "AreaOfNearMiss",
  "Description",
  "ImmediateCause",
  "RootCause",
  "CorrectiveAction",
  "remarksByReviewer",
];

// Edit the whole report (QHSE editor). Does not change the review status.
export async function PUT(req, { params }) {
  const session = await requireQhseSession();
  if (!session.ok) {
    return NextResponse.json(
      { error: "Your login has expired. Please log in again." },
      { status: 401 }
    );
  }
  if (!session.perms.canEdit) {
    return NextResponse.json(
      { error: "Only a QHSE editor can edit near miss reports." },
      { status: 403 }
    );
  }

  try {
    await connectDB();
    const { id } = await params;
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const doc = await NearMiss.findById(id);
    if (!doc) {
      return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    for (const field of EDITABLE_TEXT_FIELDS) {
      if (body[field] !== undefined) {
        doc[field] = typeof body[field] === "string" ? body[field].trim() : "";
      }
    }
    if (body.timeOfIncident !== undefined) {
      const when = new Date(body.timeOfIncident);
      if (!body.timeOfIncident || Number.isNaN(when.getTime())) {
        return NextResponse.json({ error: "Please enter a valid date and time." }, { status: 400 });
      }
      doc.timeOfIncident = when;
    }

    if (!doc.isModified()) {
      return NextResponse.json({ message: "No changes to save", data: doc }, { status: 200 });
    }

    doc.revNo = getNextRevisionNumber(doc.revNo);
    await doc.save();
    void notifyEdit("QHSE", "update", id);

    return NextResponse.json({ message: "Report updated", data: doc }, { status: 200 });
  } catch (error) {
    if (error?.name === "ValidationError") {
      const details = Object.values(error.errors || {}).map((e) => e.message).join("; ");
      return NextResponse.json({ error: `Please check the form: ${details}` }, { status: 400 });
    }
    console.error("Edit near-miss report error:", error);
    return NextResponse.json({ error: error.message || "Failed to update report" }, { status: 500 });
  }
}

export async function DELETE(req, { params }) {
  try {
    await connectDB();
    const { id } = await params;
    const doc = await NearMiss.findById(id);
    if (!doc) {
      return NextResponse.json(
        { success: false, error: "Report not found" },
        { status: 404 }
      );
    }
    await NearMiss.findByIdAndDelete(id);
    void notifyDelete("QHSE", "near-miss-form", id);
    return NextResponse.json(
      { success: true, message: "Report deleted" },
      { status: 200 }
    );
  } catch (error) {
    console.error("Delete near-miss report error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
