import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabase } from "@/app/[locale]/supabase-client";

export async function POST(req: Request) {
  try {
    const { orderId, cancellationRequestId } = await req.json();
    const authHeader = req.headers.get("authorization");
    
   
    
    const token = authHeader?.replace("Bearer ", "");
    const { data: { user } } = await supabase.auth.getUser(token);
    
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    
    // Delete or reject the cancellation request
    await supabase
      .from("cancellation_requests")
      .update({ status: "rejected" })
      .eq("id", cancellationRequestId)
      .eq("user_id", user.id);
    
    // Restore order status to previous state (processing)
    await supabase.rpc("update_order_status", {
      p_order_id: orderId,
      p_new_status: "processing",
      p_reason: "User cancelled cancellation request",
      p_user_id: user.id
    });
    
    // Refund any reversed changes (if needed)
    // This depends on your business logic
    
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error(error);
    return NextResponse.json({ error: `Failed to undo cancellation: ${error}` }, { status: 500 });
  }
}