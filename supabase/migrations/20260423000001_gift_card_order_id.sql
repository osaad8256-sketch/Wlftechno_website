-- Add order_id to gift_cards table for easier tracking
DO $$ 
BEGIN 
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name='gift_cards' AND column_name='order_id') THEN
        ALTER TABLE gift_cards ADD COLUMN order_id UUID REFERENCES orders(id);
    END IF;
END $$;
