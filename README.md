 <div align="center">

# ⚡ WLF TECHNO

### NEXT-GENERATION ELECTRONICS E-COMMERCE PLATFORM

**Technology. Innovation. Experience.**

A modern electronics shopping platform built to deliver a seamless digital shopping experience with smart features, secure checkout, and multilingual support.

<br/>

![Next.js](https://img.shields.io/badge/Next.js-16.2.1-black?style=for-the-badge&logo=next.js)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Backend-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)
![Stripe](https://img.shields.io/badge/Stripe-Payments-635BFF?style=for-the-badge&logo=stripe&logoColor=white)

</div>

---

## 🚀 About The Project

**WLF TECHNO** is a modern e-commerce website designed for discovering and shopping for electronic products.

The platform combines a modern interface, organized product browsing, shopping cart functionality, account management, and integrated payment capabilities.

Built with Next.js, React, and TypeScript, the project aims to provide a smooth and accessible shopping experience for both Arabic and English users.

## ✨ Key Features

### 🛍️ Shopping Experience
- Product browsing and shopping pages.
- Collections and featured products.
- Special offers and promotions.
- Favorites and wishlist functionality.
- Shopping cart management.
- Checkout experience.

### 👤 User Account
- User authentication pages.
- Personal profile management.
- Forgot and reset password pages.
- Order history and tracking interface.
- Wallet interface.
- Gift cards.

### 💳 Payments & Backend
- Stripe payment integration.
- Supabase client integration.
- Checkout session API.
- Order management API.
- Verification API endpoints.

### 🌍 Multilingual Experience
- Arabic and English support.
- Internationalization using `next-intl`.
- Locale-based routing.
- Language-aware user interface.

## 🧩 Platform Architecture

```mermaid
flowchart TD
    A["WLF TECHNO"] --> B["Next.js Application"]
    B --> C["Frontend Interface"]
    B --> D["API Routes"]
    C --> E["Shopping Experience"]
    C --> F["User Accounts"]
    C --> G["Orders & Favorites"]
    D --> H["Supabase Integration"]
    D --> I["Stripe Payments"]
    D --> J["Order Processing"]
```

## 🔄 Shopping Workflow

```mermaid
flowchart TD
    A["Visit Website"] --> B["Browse Products"]
    B --> C["Select Products"]
    C --> D["Add to Cart"]
    D --> E["Checkout"]
    E --> F["Payment Session"]
    F --> G["Order Management"]
    G --> H["Orders Page"]
```

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| Next.js 16 | Full-stack React framework |
| React 19 | User interface |
| TypeScript | Type-safe development |
| Tailwind CSS 4 | Styling |
| Supabase | Backend integration |
| Stripe | Payment integration |
| next-intl | Internationalization |
| Framer Motion | Animations |
| Radix UI | UI components |
| Lucide React | Icons |
| React Hook Form | Form management |
| Zod | Data validation |

## 📂 Project Structure

```text
WLF TECHNO/
│
├── app/
│   ├── api/
│   │   ├── create-checkout-session/
│   │   ├── orders/
│   │   ├── translate/
│   │   └── verification/
│   │
│   └── [locale]/
│       ├── shop/
│       ├── collections/
│       ├── cart/
│       ├── checkout/
│       ├── favorites/
│       ├── featured/
│       ├── offers/
│       ├── orders/
│       ├── profile/
│       ├── wallet/
│       ├── gift-cards/
│       ├── contact/
│       ├── about/
│       └── page.tsx
│
├── components/
├── context/
├── hooks/
├── i18n/
├── lib/
├── messages/
│   ├── ar.json
│   └── en.json
│
├── public/
├── supabase/
├── middleware.ts
├── next.config.ts
├── package.json
└── tsconfig.json
```

## ⚙️ Getting Started

### Prerequisites

Make sure you have installed:

- Node.js (LTS recommended)
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/osaad8256-sketch/Wlftechno_website.git
```

### 2. Navigate to the Project

```bash
cd Wlftechno_website
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the root directory.

Add the required configuration values for your Supabase and Stripe integrations, based on the environment variables used by the application.

**Important:** Never publish secret API keys or environment credentials.

### 5. Start Development Server

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

### 6. Production Build

```bash
npm run build
npm run start
```

## 📜 Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start development server |
| `npm run build` | Build production application |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |

## 🔐 Security

- Environment files are excluded from Git.
- API credentials should remain private.
- Payment processing uses Stripe integration.
- Backend integrations should validate incoming requests.
- Never expose private service keys in frontend code.

## 📸 Screenshots

Add screenshots of the actual website to showcase its interface.

Suggested screenshots:

- Homepage
- Shop & Products
- Product Collections
- Shopping Cart
- Checkout
- Arabic & English Interface

## 🎯 Project Vision

WLF TECHNO aims to combine modern e-commerce technology with a user-friendly shopping experience.

The platform focuses on:

- Modern digital shopping.
- Organized product discovery.
- Secure payment integration.
- Multilingual accessibility.
- Scalable application architecture.

## 👨‍💻 Developer

**Osama**

GitHub: [@osaad8256-sketch](https://github.com/osaad8256-sketch)

## 📌 Repository

[WLF TECHNO – GitHub Repository](https://github.com/osaad8256-sketch/Wlftechno_website)

---

<div align="center">

# ⚡ WLF TECHNO

### POWERING YOUR DIGITAL WORLD.

*Built with passion for technology and innovation.*

</div>
