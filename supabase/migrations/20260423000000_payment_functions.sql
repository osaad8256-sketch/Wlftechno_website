-- Add payment columns to orders table if they don't exist
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='wallet_amount') THEN
        ALTER TABLE orders ADD COLUMN wallet_amount NUMERIC DEFAULT 0;
    END IF;
    
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='gift_card_amount') THEN
        ALTER TABLE orders ADD COLUMN gift_card_amount NUMERIC DEFAULT 0;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='gift_card_id') THEN
        ALTER TABLE orders ADD COLUMN gift_card_id UUID REFERENCES gift_cards(id);
    END IF;

    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='orders' AND column_name='type') THEN
        ALTER TABLE orders ADD COLUMN type TEXT DEFAULT 'product';
    END IF;
END $$;

-- Function to deduct wallet balance safely
CREATE OR REPLACE FUNCTION deduct_wallet_balance(
  p_user_id UUID,
  p_amount NUMERIC,
  p_order_id UUID
) RETURNS VOID AS $$
DECLARE
  v_wallet_id UUID;
  v_current_balance NUMERIC;
BEGIN
  -- Get wallet and lock the row
  SELECT id, balance_cash INTO v_wallet_id, v_current_balance
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_wallet_id IS NULL THEN
    RAISE EXCEPTION 'Wallet not found';
  END IF;

  IF v_current_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient wallet balance';
  END IF;

  -- Deduct balance
  UPDATE wallets
  SET balance_cash = balance_cash - p_amount,
      updated_at = NOW()
  WHERE id = v_wallet_id;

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
    'Order payment (Order ID: ' || p_order_id || ')',
    'completed',
    NOW(),
    jsonb_build_object('order_id', p_order_id)
  );
END;
$$ LANGUAGE plpgsql;

-- Function to rollback payment (revert wallet and gift card)
CREATE OR REPLACE FUNCTION rollback_order_payment(
  p_order_id UUID
) RETURNS VOID AS $$
DECLARE
  v_wallet_amount NUMERIC;
  v_gift_card_amount NUMERIC;
  v_user_id UUID;
  v_gift_card_id UUID;
BEGIN
  -- Get order payment details
  SELECT user_id, wallet_amount, gift_card_amount, gift_card_id 
  INTO v_user_id, v_wallet_amount, v_gift_card_amount, v_gift_card_id
  FROM orders
  WHERE id = p_order_id;

  -- Revert wallet if used
  IF v_wallet_amount > 0 THEN
    UPDATE wallets
    SET balance_cash = balance_cash + v_wallet_amount,
        updated_at = NOW()
    WHERE user_id = v_user_id;

    INSERT INTO wallet_transactions (
      user_id,
      wallet_id,
      amount,
      type,
      description,
      status,
      created_at,
      metadata
    ) SELECT 
      v_user_id,
      id,
      v_wallet_amount,
      'refund',
      'Refund for cancelled order (Order ID: ' || p_order_id || ')',
      'completed',
      NOW(),
      jsonb_build_object('order_id', p_order_id, 'is_rollback', true)
    FROM wallets WHERE user_id = v_user_id;
  END IF;

  -- Revert gift card if used
  IF v_gift_card_amount > 0 AND v_gift_card_id IS NOT NULL THEN
    UPDATE gift_cards
    SET is_used = FALSE,
        used_at = NULL,
        used_by = NULL
    WHERE id = v_gift_card_id;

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
      v_gift_card_id,
      v_user_id,
      v_gift_card_amount,
      'refund',
      'Refund for cancelled order (Order ID: ' || p_order_id || ')',
      'completed',
      NOW(),
      jsonb_build_object('order_id', p_order_id, 'is_rollback', true)
    );
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to deduct gift card balance safely
CREATE OR REPLACE FUNCTION deduct_gift_card_balance(
  p_gift_card_id UUID,
  p_user_id UUID,
  p_amount NUMERIC,
  p_order_id UUID
) RETURNS VOID AS $$
DECLARE
  v_current_amount NUMERIC;
  v_is_used BOOLEAN;
  v_is_active BOOLEAN;
BEGIN
  -- Get gift card and lock the row
  SELECT amount, is_used, is_active INTO v_current_amount, v_is_used, v_is_active
  FROM gift_cards
  WHERE id = p_gift_card_id
  FOR UPDATE;

  IF v_current_amount IS NULL THEN
    RAISE EXCEPTION 'Gift card not found';
  END IF;

  IF NOT v_is_active THEN
    RAISE EXCEPTION 'Gift card is inactive';
  END IF;

  IF v_is_used THEN
    RAISE EXCEPTION 'Gift card already used';
  END IF;

  IF v_current_amount < p_amount THEN
    RAISE EXCEPTION 'Insufficient gift card balance';
  END IF;

  -- Mark as used and update metadata if needed
  UPDATE gift_cards
  SET is_used = TRUE,
      used_at = NOW(),
      used_by = p_user_id
  WHERE id = p_gift_card_id;

  -- Insert transaction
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
    p_gift_card_id,
    p_user_id,
    p_amount,
    'redemption',
    'Order payment (Order ID: ' || p_order_id || ')',
    'completed',
    NOW(),
    jsonb_build_object('order_id', p_order_id)
  );
END;
$$ LANGUAGE plpgsql;

-- Function to increment wallet balance safely
CREATE OR REPLACE FUNCTION increment_wallet_balance(
  p_user_id UUID,
  p_amount NUMERIC,
  p_wallet_type TEXT, -- 'cash' or 'auction'
  p_order_id UUID
) RETURNS VOID AS $$
DECLARE
  v_wallet_id UUID;
BEGIN
  -- Get wallet and lock the row
  SELECT id INTO v_wallet_id
  FROM wallets
  WHERE user_id = p_user_id
  FOR UPDATE;

  IF v_wallet_id IS NULL THEN
    -- Create wallet if it doesn't exist
    INSERT INTO wallets (user_id, balance_cash, balance_auction, is_active)
    VALUES (p_user_id, 0, 0, true)
    RETURNING id INTO v_wallet_id;
  END IF;

  -- Increment balance based on type
  IF p_wallet_type = 'auction' THEN
    UPDATE wallets
    SET balance_auction = balance_auction + p_amount,
        updated_at = NOW()
    WHERE id = v_wallet_id;
  ELSE
    UPDATE wallets
    SET balance_cash = balance_cash + p_amount,
        updated_at = NOW()
    WHERE id = v_wallet_id;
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
    'deposit',
    'Wallet topup (Order ID: ' || p_order_id || ')',
    'completed',
    NOW(),
    jsonb_build_object('order_id', p_order_id, 'wallet_type', p_wallet_type)
  );
END;
$$ LANGUAGE plpgsql;
