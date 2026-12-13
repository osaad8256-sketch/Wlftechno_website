-- Update increment_wallet_balance to remove automatic wallet creation
-- Wallets should now only be created during sign-up (auth callback)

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
    RAISE EXCEPTION 'Wallet not found for user %', p_user_id;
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
