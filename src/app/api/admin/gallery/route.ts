import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, isAdminUser, isManagerUser } from "@/lib/auth/session";
import { saveGalleryUpload } from "@/lib/services/admin";
import { listGalleryCategories, listGalleryImages } from "@/lib/services/catalog";
import { getSqliteDb } from "@/lib/db/sqlite";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const user = await getCurrentUser();
  const [categories, images] = await Promise.all([
    listGalleryCategories(),
    listGalleryImages(isAdminUser(user)),
  ]);
  return NextResponse.json({ categories, images });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const title = String(formData.get("title") || "").trim();
    const caption = String(formData.get("caption") || "").trim();
    const categoryId = String(formData.get("categoryId") || "").trim() || null;
    const sectionTag = String(formData.get("sectionTag") || "").trim() || null;

    if (!file || !title) {
      return NextResponse.json(
        { error: "Image file and title are required" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const created = await saveGalleryUpload(user, {
      fileBuffer: Buffer.from(arrayBuffer),
      fileName: file.name,
      mimeType: file.type,
      title,
      caption,
      categoryId,
      sectionTag,
    });
    return NextResponse.json({ image: created }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = (await req.json()) as {
    id: string;
    title?: string;
    caption?: string;
    displayOrder?: number;
    isActive?: boolean;
  };
  if (!body.id) return NextResponse.json({ error: "id required" }, { status: 400 });

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin
      .from("gallery_images")
      .update({
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.caption !== undefined ? { caption: body.caption } : {}),
        ...(body.displayOrder !== undefined ? { display_order: body.displayOrder } : {}),
        ...(body.isActive !== undefined ? { is_active: body.isActive } : {}),
      })
      .eq("id", body.id);
    return NextResponse.json({ ok: true });
  }

  const db = getSqliteDb();
  db.prepare(
    `UPDATE gallery_images
     SET title = COALESCE(?, title),
         caption = COALESCE(?, caption),
         display_order = COALESCE(?, display_order),
         is_active = COALESCE(?, is_active),
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    body.title ?? null,
    body.caption ?? null,
    body.displayOrder ?? null,
    body.isActive !== undefined ? (body.isActive ? 1 : 0) : null,
    body.id
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !isManagerUser(user)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  if (isSupabaseConfigured()) {
    const admin = createSupabaseAdminClient()!;
    await admin.from("gallery_images").delete().eq("id", id);
    return NextResponse.json({ ok: true });
  }
  const db = getSqliteDb();
  db.prepare("DELETE FROM gallery_images WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}
