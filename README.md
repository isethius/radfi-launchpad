# RadFi Launchpad

A Bitcoin-native token launchpad for creating and managing Rune tokens on the Bitcoin blockchain. Built with React, TypeScript, and Vite.

## Features

- **Rune Token Etching** - Create new Rune tokens with custom parameters
- **Airdrop Distribution** - Distribute tokens to multiple holders
- **BIP322 Authentication** - Secure wallet authentication using Bitcoin message signing
- **Xverse Wallet Integration** - Native support for Xverse wallet

## Prerequisites

- Node.js 18+
- npm or yarn
- [Xverse Wallet](https://www.xverse.app/) browser extension

## Getting Started

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment

Copy the example environment file and configure your settings:

```bash
cp .env.example .env
```

### 3. Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_RADFI_API` | RadFi API endpoint | Yes |
| `VITE_NETWORK` | Bitcoin network (`mainnet` or `testnet`) | Yes |
| `VITE_PARTNER_FEE_BPS` | Partner fee in basis points (100 = 1%) | No |
| `VITE_PARTNER_FEE_RECIPIENT` | BTC address for partner fees | No |
| `VITE_SENTRY_DSN` | Sentry DSN for error tracking | No |

### 4. Start Development Server

```bash
npm run dev
```

The app will be available at `http://localhost:5173`

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |
| `npm run lint` | Run ESLint |
| `npm test` | Run tests in watch mode |
| `npm run test:run` | Run tests once |

## Architecture

```
src/
├── components/       # React components
│   ├── ErrorBoundary.tsx
│   ├── Header.tsx
│   └── ...
├── hooks/           # Custom React hooks
│   ├── useWallet.ts      # Wallet connection
│   ├── useRadFiAuth.ts   # Authentication
│   └── useEtch.ts        # Token etching
├── services/        # API and business logic
│   ├── radfiApi.ts       # RadFi API client
│   ├── authService.ts    # BIP322 auth
│   ├── walletService.ts  # Wallet operations
│   ├── etchService.ts    # Token etching
│   └── airdropService.ts # Airdrop distribution
├── types/           # TypeScript types
├── utils/           # Utility functions
└── main.tsx         # App entry point
```

### Layer Pattern

1. **Components** - UI presentation, minimal logic
2. **Hooks** - State management, React integration
3. **Services** - Business logic, API calls, pure functions

## Authentication Flow

1. User connects Xverse wallet
2. App generates timestamped message with nonce
3. User signs message with BIP322 protocol
4. Signature submitted to RadFi API
5. JWT tokens stored for session
6. Tokens auto-refresh at 90% of lifetime

## Testing

Tests are written with Vitest and React Testing Library:

```bash
# Run all tests
npm run test:run

# Run tests in watch mode
npm test

# Run specific test file
npm test -- authService
```

## Production Deployment

### Build

```bash
npm run build
```

Output is in the `dist/` directory.

### Error Tracking

For production error tracking, set `VITE_SENTRY_DSN` to your Sentry project DSN. Errors are only reported in production builds.

### Security Considerations

- CSP headers are configured for XSS protection
- All user inputs are sanitized
- BIP322 signatures verify wallet ownership
- Tokens are stored in localStorage with expiry validation

## License

Proprietary - All rights reserved
