import { supabase } from "@/app/[locale]/supabase-client";
import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";


const FACE_API_KEY = "Xgq0qLNW6bsqnzLhLEEYZ0iYbE0n1tM7";
const FACE_API_SECRET = "oFWlCdoLYqhEY04JQKwMhpi7QmfCkVml";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const image = formData.get("image") as File | null;
    const verificationId = formData.get("verification_id") as string | null;
    const userId = formData.get("user_id") as string | null;

    console.log("=== FACE API ===", { verificationId, userId });

    if (!image) return NextResponse.json({ success: false, error: "No image provided" }, { status: 400 });
    if (!userId) return NextResponse.json({ success: false, error: "user_id is required" }, { status: 400 });

    // Step 1: Face++ detection
    const bytes = await image.arrayBuffer();
    const base64 = Buffer.from(bytes).toString("base64");

    const faceResponse = await fetch("https://api-us.faceplusplus.com/facepp/v3/detect", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        api_key: FACE_API_KEY,
        api_secret: FACE_API_SECRET,
        image_base64: base64,
        return_attributes: "gender,age,emotion",
      }),
    });

    const dataFace = await faceResponse.json();
    const hasFace = Array.isArray(dataFace.faces) && dataFace.faces.length > 0;
    console.log("Face API response:", dataFace);
    if (!hasFace) {
      return NextResponse.json({ success: false, error: "No face detected in the image", face_count: 0 });
    }

    let finalVerificationId = verificationId;

    if (finalVerificationId) {
      const { data: existing } = await supabase
        .from("merchant_verifications")
        .select("id")
        .eq("id", finalVerificationId)
        .maybeSingle();

      if (!existing) {
        console.log("Verification ID not found, searching for existing draft...");
        finalVerificationId = null;
      }
    }

    if (!finalVerificationId) {
      const { data: existingDraft } = await supabase
        .from("merchant_verifications")
        .select("id")
        .eq("user_id", userId)
        .eq("status", "draft")
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();

      if (existingDraft) {
        finalVerificationId = existingDraft.id;
        console.log("Found existing draft:", finalVerificationId);
      }
    }

    if (!finalVerificationId) {
      const { data: newVerif, error: verifError } = await supabase
        .from("merchant_verifications")
        .insert({ user_id: userId, status: "draft", current_step: 1 })
        .select()
        .single();

      console.log("Insert result:", { newVerif, verifError });

      if (verifError || !newVerif) {
        return NextResponse.json(
          { success: false, error: "Failed to create verification: " + verifError?.message },
          { status: 500 }
        );
      }

      finalVerificationId = newVerif.id;
    }

    // Step 3: Upload image
    const filePath = `verifications/${finalVerificationId}.jpg`;
    const { error: uploadError } = await supabase.storage
      .from("installmentData")
      .upload(filePath, image, { contentType: image.type, upsert: true });

    if (uploadError) {
      return NextResponse.json({ success: false, error: "Image upload failed: " + uploadError.message }, { status: 500 });
    }

    const { data: publicUrlData } = supabase.storage.from("installmentData").getPublicUrl(filePath);
    const imageUrl = publicUrlData.publicUrl;

    // Step 4: Save face record
    const { data: faceRecord, error: faceError } = await supabase
      .from("verification_face")
      .upsert(
        {
          verification_id: finalVerificationId,
          image_url: imageUrl,
          raw_response: dataFace.faces[0].attributes,
          status: "completed",
          liveness_passed: true,
          face_matched: true,
        },
        { onConflict: "verification_id" }
      )
      .select()
      .single();
    if (faceError) {
      console.error("Face upsert error:", faceError);
      return NextResponse.json({ success: false, error: "Failed to save face data: " + faceError.message }, { status: 500 });
    }

    // Step 5: Update merchant_verifications
    await supabase
      .from("merchant_verifications")
      .update({ face_image: imageUrl, current_step: 2 })
      .eq("id", finalVerificationId);

    const attributes = dataFace.faces[0].attributes;

    return NextResponse.json({
      success: true,
      verification_id: finalVerificationId,
      image_url: imageUrl,
      face_count: dataFace.faces.length,
      age: attributes?.age?.value,
      gender: attributes?.gender?.value,
      emotions: attributes?.emotion,
      attributes,
      db: faceRecord,
    });

  } catch (error: any) {
    console.error("Face API error:", error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

