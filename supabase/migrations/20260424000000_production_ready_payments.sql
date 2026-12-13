-- Add idempotency_key and wallet_type to orders table
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='idempotency_key') THEN
        ALTER TABLE orders ADD COLUMN idempotency_key TEXT UNIQUE;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='wallet_type') THEN
        ALTER TABLE orders ADD COLUMN wallet_type TEXT DEFAULT 'cash';
    END IF;
END $$;

-- Update deduct_wallet_balance to support wallet type
CREATE OR REPLACE FUNCTION deduct_wallet_balance(
  p_user_id UUID,
  p_amount NUMERIC,
  p_order_id UUID,
  p_wallet_type TEXT DEFAULT 'cash'
) RETURNS VOID AS $$
DECLARE
  v_wallet_id UUID;
  v_current_balance NUMERIC;
BEGIN
  -- Get wallet and lock the row
  SELECT id INTO v_wallet_id
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_wallet_id IS NULL THEN
    RAISE EXCEPTION 'Wallet not found';
  END IF;

  -- Get correct balance based on type
  IF p_wallet_type = 'auction' THEN
    SELECT balance_auction INTO v_current_balance FROM wallets WHERE id = v_wallet_id;
  ELSE
    SELECT balance_cash INTO v_current_balance FROM wallets WHERE id = v_wallet_id;
  END IF;

  IF v_current_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient % wallet balance', p_wallet_type;
  END IF;

  -- Deduct balance
  IF p_wallet_type = 'auction' THEN
    UPDATE wallets SET balance_auction = balance_auction - p_amount, updated_at = NOW() WHERE id = v_wallet_id;
  ELSE
    UPDATE wallets SET balance_cash = balance_cash - p_amount, updated_at = NOW() WHERE id = v_wallet_id;
  END IF;

  -- Insert transaction
  INSERT INTO wallet_transactions (
    user_id,
    wallet_id,
    amount,
    type,
    description,
    status,
    created_at,
    metadata
  ) VALUES (
    p_user_id,
    v_wallet_id,
    p_amount,
    'purchase',
    'Order payment (' || p_wallet_type || ') (Order ID: ' || p_order_id || ')',
    'completed',
    NOW(),
    jsonb_build_object('order_id', p_order_id, 'wallet_type', p_wallet_type)
  );
END;
$$ LANGUAGE plpgsql;

-- Unified fulfillment function
CREATE OR REPLACE FUNCTION fulfill_order(
  p_order_id UUID
) RETURNS VOID AS $$
DECLARE
  v_order RECORD;
  v_gc_code TEXT;
  v_gc_id UUID;
BEGIN
  -- 1. Get and lock the order
  SELECT * INTO v_order FROM orders WHERE id = p_order_id FOR UPDATE;

  IF v_order IS NULL THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_order.payment_status = 'paid' THEN
    RETURN; -- Already processed
  END IF;

  -- 2. Update order status
  UPDATE orders 
  SET payment_status = 'paid', 
      status = 'processing',
      updated_at = NOW()
  WHERE id = p_order_id;

  -- 3. Handle fulfillment based on type
  IF v_order.type = 'gift_card' THEN
    -- Generate gift card
    v_gc_code := 'WOLF-' || upper(substring(replace(gen_random_uuid()::text, '-', ''), 1, 8));
    
    INSERT INTO gift_cards (
      user_id,
      code,
      amount,
      is_active,
      is_used,
      order_id
    ) VALUES (
      v_order.user_id,
      v_gc_code,
      v_order.total,
      true,
      false,
      v_order.id
    ) RETURNING id INTO v_gc_id;

    -- Log gift card transaction
    INSERT INTO gift_card_transactions (
      gift_card_id,
      user_id,
      amount,
      type,
      description,
      status,
      created_at,
      metadata
    ) VALUES (
      v_gc_id,
      v_order.user_id,
      v_order.total,
      'purchase',
      'Gift card purchase (Order: ' || v_order.order_number || ')',
      'completed',
      NOW(),
      jsonb_build_object('order_id', v_order.id)
    );

  ELSIF v_order.type = 'wallet_topup' THEN
    -- Top up wallet
    PERFORM increment_wallet_balance(
      v_order.user_id,
      v_order.total,
      v_order.wallet_type,
      v_order.id
    );

  ELSIF v_order.type = 'product' THEN
    -- 4. Clear User Cart
    -- Delete all cart items for the user's active cart
    DELETE FROM cart_items
    WHERE cart_id IN (
      SELECT id FROM carts 
      WHERE user_id = v_order.user_id 
      AND status = 'active'
    );
  END IF;
END;
$$ LANGUAGE plpgsql;
