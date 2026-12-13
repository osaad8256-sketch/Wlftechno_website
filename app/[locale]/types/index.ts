
export interface banners {
    id: string;
    image_url: string;
    link: string;
    top: string;
    bottom: string;
    created_at: string;
    is_active: boolean;
};
export interface category {
    id: string;
    name: string;
    image_url: string;
    created_at: string;
    updated_at: string;
}
export interface SubCategory {
    id: string;
    category_id: string;
    name: string;
    image_url?: string;
    created_at?: string;
    updated_at?: string;
}
export interface auctions {
    id: string;
    name: string;
    description: string;
    start_time: string;
    end_time: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    status: string;
    current_price: number;
    start_price: number;
    image_url: string;
    last_bid: string;
    bid_increment: number;
    is_featured: boolean;
    total_bids: number;
    extension_time: number;
}
export interface AuctionRoom {
    id: string;
    auction_id: string;
    name: string;
    image_url: string;
    is_featured: boolean;
    start_price: number;
    last_bid: string;
    total_bids: number;
    description: string | null;
    image: string | null;
    status: 'active' | 'completed' | 'cancelled';
    start_time: string;
    end_time: string;
    created_at: string;
    updated_at: string;
}
export interface AuctionRoomProduct {
    id: string;
    room_id: string;
    product_id: string;
    current_price: number;
    auction_image: string;
    start_price: number;
    min_increment: number;
    winner_user_id: string | null;
    status: string;
    created_at: string;
    updated_at: string;
    products?: Product;
}
export interface AuctionBid {
    id: string;
    room_product_id: string;
    room_id: string;
    auction_id: string;
    user_id: string;
    amount: number;
    created_at: string;
    users?: {
        full_name: string | null;
    };
}
export interface AuctionMessage {
    id: string;
    room_id: string;
    user_id: string;
    message: string;
    created_at: string;
    users?: {
        full_name: string | null;
    };
}
export interface InstallmentPlan {
    id: string;
    name: string;
    months: number;
    interest_rate: number;
    Deposit: number;
}
export interface ProductInstallmentPlan {
    installment_plan_id: string;
    is_active: boolean;
    installment_plans: InstallmentPlan;
}
export interface Variant {
    id: string;
    name: string;
    sup_title: string;
    price: number;
    stock: number;
    image_url: string;
}
export interface landingPage {
    bottom_title: string;
    top_title: string;
}
export interface SearchType {
    id: string;
    image: string;
    price: number | null;
    ref_id: string;
    title: string;
    type: string;
    category_id: string | null;
    subcategory_id: string | null;
}
export interface ProductColor {
    id: string;
    name: string;
    code: string;
    url_images: {
        src: string[];
    };
    price: number;
    stock: number;
}
// types/cart.ts
export type SelectionType = 'product' | 'variant' | 'color' | string;

export interface CartItemSnapshot {
    productId: string;
    productName: string;
    productImage: string;
    variantId?: string;
    variantName?: string;
    colorId?: string;
    colorName?: string;
    colorCode?: string;
    unitPrice: number;
    discount?: number;
    discountType?: 'fixed' | 'percentage';
    basePrice: number;
}

export interface CartItem {
    id: string;
    cart_id: string;
    product_id: string;
    variant_id: string | null;
    color_id: string | null;
    selection_type: SelectionType;
    quantity: number;
    snapshot_data: CartItemSnapshot;
    created_at: string;
    updated_at: string;
}

export interface CartLine {
    id: string;
    productId: string;
    variantId: string | null;
    colorId: string | null;
    selectionType: SelectionType;
    quantity: number;
    snapshot: CartItemSnapshot;
}
export interface ProductImage {
    id: string;
    url: string;
    isMain: boolean;
}
export interface Plan {
    fee: number;
    name: string;
    months: number;
    deposit: number;
    interest_rate: number;
}

export interface Wallet {
    id: string;
    user_id: string;
    balance_cash: number;
    balance_auction: number;
    is_active: boolean;
    note: string | null;
    created_at: string;
    updated_at: string;
}

export interface WalletTransaction {
    id: string;
    wallet_id?: string;
    user_id: string;
    amount: number;
    type: "deposit" | "withdrawal" | "purchase" | "refund" | "auction_hold" | "auction_release";
    description: string;
    status: "pending" | "completed" | "failed";
    created_at: string;
    metadata?: any;
}

export interface GiftCard {
    id: string;
    is_active: boolean;
    note: string;
    code: string;
    amount: number;
    is_used: boolean;
    user_id: string; // The owner/buyer
    used_by: string | null; // The redeemer
    created_at: string;
    used_at: string | null;
}

export interface GiftCardTransaction {
    id: string;
    gift_card_id: string;
    user_id: string;
    amount: number;
    type: "redemption" | "purchase" | "cancellation";
    description: string;
    status: "pending" | "completed" | "failed";
    created_at: string;
    metadata?: any;
}

export interface Coupon {
    id: string;
    code: string;
    type: "percentage" | "fixed";
    value: number;
    max_usage: number | null;
    usage: number;
    current_usage: number;
    is_active: boolean;
    created_at: string;
}

export interface Product {
    id: string;
    name: string;
    description: string;
    created_at: string;
    updated_at: string;
    short_description: string;
    main_image: string;
    price: number;
    cost_price: number;
    discount: number;
    discount_type: "fixed" | "percentage";
    stock: number;
    is_featured: boolean;
    sku: string;
    category_id: string;
    subcategory_id: string | null;
    status: string;
    installment_activate: boolean;
    vate: number | null;
    categories: {
        id: string;
        name: string;
    };

    subcategories: {
        id: string;
        name: string;
    } | null;

    taxes: number;

    custom_installment_plans: {
        plans: Plan[];
    };

    product_installment_plans: ProductInstallmentPlan[];

    other_images: ProductImage[];

    product_colors: ProductColor[];

    variants: Variant[];
}
export interface IpApiResponse {
    ip: string;
    network: string;
    version: "IPv4" | "IPv6";

    city: string;
    region: string;
    region_code: string;

    country: string;
    country_name: string;
    country_code: string;
    country_code_iso3: string;

    country_capital: string;
    country_tld: string;

    continent_code: string;
    in_eu: boolean;

    postal: string | null;

    latitude: number;
    longitude: number;

    timezone: string;
    utc_offset: string;

    country_calling_code: string;

    currency: string;
    currency_name: string;

    languages: string;

    country_area: number;
    country_population: number;

    asn: string;
    org: string;
}

export interface Collection {
    id: string;
    name: string;
    description: string | null;
    banner_images: ProductImage[] | null;
    is_active: boolean;
    price: number;
    stock: number;
    created_at: string;
    updated_at: string;
}
