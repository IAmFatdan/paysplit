# PaySplit – Salary Splitting Application

PaySplit is a fintech frontend application designed to help users organise their salary across multiple savings wallets and beneficiaries using configurable allocation rules.

## Live Demo

- **Live Application:** https://paysplit-five.vercel.app/
- **Demo Video:** https://drive.google.com/file/d/10wKigJkwblneRe-CpP0WHyFPuWcDvH16/view?usp=drivesdk
- **GitHub Repository:** https://github.com/IAmFatdan/paysplit

## Features

- User registration, email verification and login.
- Income and salary information setup.
- KYC interface.
- Savings wallet creation and management.
- Beneficiary management.
- Fixed-amount and percentage-based split rules.
- Dashboard with salary and wallet summaries.
- Transaction history and details.
- Responsive interface.
- Backend API integration.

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

Create a `.env` file in the project root:

```env
VITE_API_BASE_URL=https://paysplit-be-dev-14573850302.europe-west1.run.app/api/v1
```

### 5. Start the development server

```bash
npm run dev
```

Open the local URL displayed in your terminal, usually `http://localhost:5173`.

### 6. Build for production

```bash
npm run build
```

The production build is generated in the `dist` directory.

## Project Approach

The application was developed using a component-based React architecture with TypeScript.

Development followed these stages:

1. Interface development using reusable React components and Tailwind CSS.
2. Authentication integration with the supplied backend.
3. Income and wallet onboarding.
4. Beneficiary management and split-rule configuration.
5. Dashboard integration with backend data.
6. Loading, error, empty states and form validation.
7. Production build and deployment using Vercel.

## API Integration

The frontend communicates with the supplied PaySplit REST API.

Axios handles HTTP requests, while an authentication interceptor attaches the user's access token to authenticated requests.

The access token is stored in session storage for the current browser session.

## Testing Notes

- Identity verification passed, but liveness verification remained incomplete because the backend verification attempt limit was reached.
- A temporary client-side assessment bypass was used to continue testing the frontend. It does not change the backend KYC status.
- The test salary account had not been issued during development, so live balance and transaction activity could not be fully demonstrated.
- No real financial transactions were represented as completed.

## Deployment

The application is deployed using Vercel.

- Framework: Vite
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL`

## Repository

https://github.com/IAmFatdan/paysplit

---

**PaySplit – Organise your salary. Allocate with purpose.**
