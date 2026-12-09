# PaySplit – Salary Splitting Application

PaySplit is a fintech frontend application designed to help users organise their salary automatically across savings wallets and beneficiaries using configurable allocation rules.

Users can create an account, complete onboarding, set up wallets, add beneficiaries, and configure how their salary should be distributed.

## Features

- **Authentication:** User registration, email verification, password setup, and login.
- **Onboarding:** Income and salary information setup.
- **KYC interface:** Identity verification and liveness verification flow.
- **Wallet management:** Create and organise savings wallets.
- **Beneficiaries:** Add and manage payment beneficiaries.
- **Split rules:** Configure fixed-amount and percentage-based allocations.
- **Dashboard:** View salary information, wallet balances, and allocation summaries.
- **Transactions:** View transaction history, transaction details, and export options.
- **Responsive interface:** Layouts designed for desktop and smaller screens.
- **API integration:** Communicates with the supplied PaySplit backend.

## Technology Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- Axios
- React Router
- TanStack Query
- React Hook Form
- Zod
- Lucide React

## Getting Started

### Prerequisites

Install the following before running the project:

- Node.js (LTS recommended)
- npm
- Git

### 1. Clone the repository

```bash
git clone https://github.com/IAmFatdan/paysplit.git
```

### 2. Navigate into the project

```bash
cd paysplit
```

### 3. Install dependencies

```bash
npm install
```

### 4. Configure environment variables

Create a `.env` file in the root directory:

```env
VITE_API_BASE_URL=https://paysplit-be-dev-14573850302.europe-west1.run.app/api/v1
```

The environment variable connects the frontend to the supplied backend API.

### 5. Start the development server

```bash
npm run dev
```

Open the local URL displayed in your terminal, usually:

```text
http://localhost:5173
```

### 6. Build for production

```bash
npm run build
```

The production files are generated in the `dist` directory.

## Project Approach

The application was developed using a component-based React architecture with TypeScript.

The implementation followed these stages:

1. **Interface development:** Built the application interface using reusable React components and Tailwind CSS.
2. **Authentication:** Integrated registration, email verification, password setup, and login with the supplied API.
3. **Onboarding:** Connected the income setup and wallet creation flows to backend endpoints.
4. **Financial configuration:** Implemented beneficiary management and split-rule configuration interfaces.
5. **Dashboard integration:** Retrieved dashboard summaries, wallet information, and transaction records from the backend.
6. **Error handling:** Added loading indicators, validation, error messages, and empty states.
7. **Production preparation:** Configured the application for production builds and deployment.

## API Integration

The frontend communicates with the supplied PaySplit REST API.

The API base URL is configured through `VITE_API_BASE_URL`.

Axios is used for HTTP requests, with an authentication interceptor that attaches the user's access token to authenticated requests.

The access token is stored in session storage for the current browser session.

## Important Testing Notes

- The supplied backend handles authentication, identity verification, salary accounts, wallets, beneficiaries, split rules, and transaction operations.
- During assessment testing, identity verification passed, but liveness verification could not be completed because the backend verification attempt limit was reached.
- A temporary client-side assessment bypass was used to continue testing the remaining frontend flows. It does not change the backend KYC status.
- The test salary account had not been issued during development, so live balance and transaction activity could not be fully demonstrated.
- No real financial transactions were represented as completed.

## Deployment

The application is configured for deployment using Vercel.

Recommended Vercel settings:

- Framework Preset: Vite
- Build Command: `npm run build`
- Output Directory: `dist`
- Environment Variable: `VITE_API_BASE_URL`

## Repository

GitHub: https://github.com/IAmFatdan/paysplit

---

**PaySplit – Organise your salary. Allocate with purpose.**