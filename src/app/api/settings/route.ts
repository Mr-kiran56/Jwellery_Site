import { NextResponse } from "next/server";
import { isAdminAuthenticated } from "@/lib/auth";
import { getWhatsAppContacts, updateWhatsAppContacts } from "@/lib/data-store";

export async function GET() {
  try {
    const whatsapp_contacts = await getWhatsAppContacts();
    return NextResponse.json({ whatsapp_contacts });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to load store settings.",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      whatsapp_contacts?: Array<{ id?: string; label?: string; number?: string }>;
    };

    if (!Array.isArray(body.whatsapp_contacts)) {
      return NextResponse.json(
        { error: "whatsapp_contacts must be an array." },
        { status: 400 }
      );
    }

    if (body.whatsapp_contacts.length > 2) {
      return NextResponse.json(
        { error: "You can link at most 2 WhatsApp numbers." },
        { status: 400 }
      );
    }

    const whatsapp_contacts = await updateWhatsAppContacts(
      body.whatsapp_contacts
    );
    return NextResponse.json({ whatsapp_contacts });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to save WhatsApp settings.",
      },
      { status: 400 }
    );
  }
}
