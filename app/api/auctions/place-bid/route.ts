import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { supabase } from "@/app/[locale]/supabase-client";



export async function POST(req: Request) {
  try {
    // 1. Verify auth - Get user from session
   

    const { data: { user }, error: authError } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Unauthorized - Please login first" },
        { status: 401 }
      );
    }

    // 2. Validate request body
    const body = await req.json();
    const { roomId, auctionId, productId, amount, paymentMethod } = body;

    if (!roomId || !auctionId || !productId || !amount || !paymentMethod) {
      return NextResponse.json(
        { error: "Missing required fields: roomId, auctionId, productId, amount, paymentMethod" },
        { status: 400 }
      );
    }

    if (!["cash", "auction"].includes(paymentMethod)) {
      return NextResponse.json(
        { error: "Invalid payment method. Must be 'cash' or 'auction'" },
        { status: 400 }
      );
    }

    if (amount <= 0) {
      return NextResponse.json(
        { error: "Amount must be greater than 0" },
        { status: 400 }
      );
    }

    // 3. Check room is still active
    const { data: room, error: roomError } = await supabase
      .from("auctions_rooms")
      .select("id, status, end_time")
      .eq("id", roomId)
      .single();

    if (roomError || !room) {
      return NextResponse.json({ error: "Room not found" }, { status: 404 });
    }

    if (room.status !== "active") {
      return NextResponse.json(
        { error: "This auction room is not active" },
        { status: 400 }
      );
    }

    if (new Date(room.end_time) <= new Date()) {
      return NextResponse.json(
        { error: "This auction room has ended" },
        { status: 400 }
      );
    }

    // 4. Check product exists and is active
    const { data: currentProduct, error: productError } = await supabase
      .from("rooms_products")
      .select("id, winner_user_id, current_price, min_increment, price, is_active, close_after, end_date, extract_time")
      .eq("id", productId)
      .single();

    if (productError || !currentProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    if (!currentProduct.is_active) {
      return NextResponse.json(
        { error: "This product is no longer available for bidding" },
        { status: 400 }
      );
    }

    // 5. Check if user is already the highest bidder
    if (currentProduct.winner_user_id === user.id) {
      return NextResponse.json(
        { error: "You are already the highest bidder for this product" },
        { status: 400 }
      );
    }

    // 6. Validate bid amount
    const basePrice = currentProduct.current_price || currentProduct.price || 0;
    const minIncrement = currentProduct.min_increment || 0;
    const minRequired = basePrice + minIncrement;

    if (amount < minRequired) {
      return NextResponse.json(
        { error: `Minimum bid required is ${minRequired} (base: ${basePrice} + increment: ${minIncrement})` },
        { status: 400 }
      );
    }

    // 7. Check user is a participant in this auction room
    const { data: participant, error: participantError } = await supabase
      .from("auction_room_participants")
      .select("id")
      .eq("user_id", user.id)
      .eq("room_id", roomId)
      .maybeSingle();

    if (participantError) {
      return NextResponse.json(
        { error: "Failed to verify participation" },
        { status: 500 }
      );
    }

    if (!participant) {
      return NextResponse.json(
        { error: "You are not registered as a participant in this auction room" },
        { status: 403 }
      );
    }

    // 8. Check wallet balance
    const { data: wallet, error: walletError } = await supabase
      .from("wallets")
      .select("*")
      .eq("user_id", user.id)
      .single();

    if (walletError || !wallet) {
      return NextResponse.json(
        { error: "Wallet not found. Please contact support" },
        { status: 404 }
      );
    }

    const balance = paymentMethod === "cash" ? wallet.balance_cash : wallet.balance_auction;

    if (balance < amount) {
      return NextResponse.json(
        { 
          error: `Insufficient ${paymentMethod} balance`, 
          required: amount,
          available: balance 
        },
        { status: 400 }
      );
    }

    // 9. Start transaction using Supabase RPC or manual rollback
    // Fetch all previous bids that haven't been returned
    const { data: previousBids, error: bidsError } = await supabase
      .from("auction_bids")
      .select("*")
      .eq("product_id", productId)
      .eq("is_return", false)
      .neq("user_id", user.id); // Exclude current user's bids

    if (bidsError) {
      return NextResponse.json(
        { error: "Failed to fetch previous bids" },
        { status: 500 }
      );
    }

    // Refund previous bidders
    for (const bid of previousBids || []) {
      try {
        // Get bidder's wallet
        const { data: bidderWallet, error: bidderWalletError } = await supabase
          .from("wallets")
          .select("*")
          .eq("user_id", bid.user_id)
          .single();

        if (bidderWalletError || !bidderWallet) {
          console.error(`Wallet not found for user ${bid.user_id}`);
          continue;
        }

        // Refund to auction balance
        const { error: refundError } = await supabase
          .from("wallets")
          .update({
            balance_auction: bidderWallet.balance_auction + bid.amount,
            updated_at: new Date().toISOString(),
          })
          .eq("id", bidderWallet.id);

        if (refundError) {
          console.error(`Failed to refund user ${bid.user_id}:`, refundError);
          continue;
        }

        // Mark bid as returned
        await supabase
          .from("auction_bids")
          .update({
            is_return: true,
            updated_at: new Date().toISOString(),
          })
          .eq("id", bid.id);

        // Log refund transaction
        await supabase.from("wallet_transactions").insert({
          user_id: bid.user_id,
          wallet_id: bidderWallet.id,
          amount: bid.amount,
          type: "refund",
          description: `Refund - outbid on product ${productId} in auction ${auctionId}`,
          status: "completed",
          created_at: new Date().toISOString(),
        });
      } catch (err) {
        console.error(`Error processing refund for bid ${bid.id}:`, err);
      }
    }

    // 10. Deduct amount from current user's wallet
    const walletUpdate = paymentMethod === "cash"
      ? { balance_cash: wallet.balance_cash - amount }
      : { balance_auction: wallet.balance_auction - amount };

    const { error: deductError } = await supabase
      .from("wallets")
      .update({
        ...walletUpdate,
        updated_at: new Date().toISOString(),
      })
      .eq("user_id", user.id);

    if (deductError) {
      return NextResponse.json(
        { error: "Failed to deduct from wallet. Please try again." },
        { status: 500 }
      );
    }

    // 11. Create new bid record
    const { data: newBid, error: insertBidError } = await supabase
      .from("auction_bids")
      .insert({
        room_id: roomId,
        auction_id: auctionId,
        product_id: productId,
        user_id: user.id,
        amount: amount,
        is_return: false,
        created_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertBidError) {
      // Rollback wallet deduction
      const rollbackUpdate = paymentMethod === "cash"
        ? { balance_cash: wallet.balance_cash }
        : { balance_auction: wallet.balance_auction };
      
      await supabase
        .from("wallets")
        .update({
          ...rollbackUpdate,
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);

      return NextResponse.json(
        { error: "Failed to place bid. Please try again." },
        { status: 500 }
      );
    }

    // 12. Update product with new winner, current price, and extend time if needed
    const productUpdate: any = {
      current_price: amount,
      winner_user_id: user.id,
      updated_at: new Date().toISOString(),
    };

    // Time extension logic (close_after & extract_time)
    const currentEndDate = new Date(currentProduct.end_date || room.end_time);
    const now = new Date();
    const diffSeconds = (currentEndDate.getTime() - now.getTime()) / 1000;

    // A. extract_time logic (if less than 30 minutes remain)
    if (diffSeconds > 0 && diffSeconds < 1800) { // 30 minutes = 1800 seconds
      const extractSeconds = parseInt(currentProduct.extract_time || "0");
      if (extractSeconds > 0) {
        const newEndDate = new Date(currentEndDate.getTime() + extractSeconds * 1000);
        productUpdate.end_date = newEndDate.toISOString();
      }
    }
    // B. close_after logic (fallback or additional check)
    else if (currentProduct.close_after) {
      const extensionSeconds = parseInt(currentProduct.close_after);
      if (!isNaN(extensionSeconds) && diffSeconds < extensionSeconds) {
        const newEndDate = new Date(now.getTime() + extensionSeconds * 1000);
        productUpdate.end_date = newEndDate.toISOString();
      }
    }

    const { error: updateProductError } = await supabase
      .from("rooms_products")
      .update(productUpdate)
      .eq("id", productId);

    if (updateProductError) {
      // Log error but don't fail the request since bid was placed
      console.error("Failed to update product:", updateProductError);
    }

    // 13. Log the bid transaction
    await supabase.from("wallet_transactions").insert({
      user_id: user.id,
      wallet_id: wallet.id,
      amount: amount,
      type: "bid",
      description: `Bid placed on product ${productId} in auction room ${roomId}`,
      status: "completed",
      created_at: new Date().toISOString(),
    });

    // 14. Return success response with bid details
    return NextResponse.json({
      success: true,
      data: {
        bidId: newBid.id,
        productId: productId,
        amount: amount,
        currentHighestBidder: user.id,
        message: "Bid placed successfully"
      }
    });

  } catch (error: any) {
    console.error("Place bid error:", error);
    return NextResponse.json(
      { error: error.message || "An unexpected error occurred while placing your bid" },
      { status: 500 }
    );
  }
}