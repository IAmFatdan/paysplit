import { useState } from "react";
import AuthPage from "./components/AuthPage";
import KycPage from "./components/KycPage";
import IncomeSetup from "./components/IncomeSetup";
import WalletSetup from "./components/WalletSetup";
import { Dashboard } from "./components/Dashboard";
import BeneficiarySetup from "./components/BeneficiarySetup";
import SplitRules from "./components/SplitRules";

const KYC_KEY = "paysplit_assessment_kyc_skipped";
const INCOME_KEY = "paysplit_income_completed";
const WALLET_KEY = "paysplit_wallet_setup_completed";
const BENEFICIARY_KEY = "paysplit_beneficiary_setup_completed";
const SPLIT_RULES_KEY = "paysplit_split_rules_completed";

export default function App() {
  const [authenticated, setAuthenticated] = useState(
    Boolean(sessionStorage.getItem("paysplit_token")),
  );

  const [kycSkipped, setKycSkipped] = useState(
    sessionStorage.getItem(KYC_KEY) === "true",
  );

  const [incomeCompleted, setIncomeCompleted] = useState(
    sessionStorage.getItem(INCOME_KEY) === "true",
  );

  const [walletsCompleted, setWalletsCompleted] = useState(
    sessionStorage.getItem(WALLET_KEY) === "true",
  );

  const [beneficiariesCompleted, setBeneficiariesCompleted] = useState(
    sessionStorage.getItem(BENEFICIARY_KEY) === "true",
  );

  const [splitRulesCompleted, setSplitRulesCompleted] = useState(
    sessionStorage.getItem(SPLIT_RULES_KEY) === "true",
  );

  const handleLogout = () => {
    sessionStorage.removeItem("paysplit_token");
    sessionStorage.removeItem(KYC_KEY);
    sessionStorage.removeItem(INCOME_KEY);
    sessionStorage.removeItem(WALLET_KEY);
    setAuthenticated(false);
    setKycSkipped(false);
    setIncomeCompleted(false);
    setWalletsCompleted(false);
  };

  if (!authenticated) {
    return <AuthPage onAuthenticated={() => setAuthenticated(true)} />;
  }

  if (!kycSkipped) {
    return (
      <KycPage
        onComplete={() => {
          sessionStorage.setItem(KYC_KEY, "true");
          setKycSkipped(true);
        }}
      />
    );
  }

  if (!incomeCompleted) {
    return (
      <IncomeSetup
        onComplete={() => {
          sessionStorage.setItem(INCOME_KEY, "true");
          setIncomeCompleted(true);
        }}
      />
    );
  }

  if (!walletsCompleted) {
    return (
      <WalletSetup
        onComplete={() => {
          sessionStorage.setItem(WALLET_KEY, "true");
          setWalletsCompleted(true);
        }}
      />
    );
  }

  if (!beneficiariesCompleted) {
    return (
      <BeneficiarySetup
        onComplete={() => {
          sessionStorage.setItem(BENEFICIARY_KEY, "true");
          setBeneficiariesCompleted(true);
        }}
      />
    );
  }

  if (!splitRulesCompleted) {
    return (
      <SplitRules
        onComplete={() => {
          sessionStorage.setItem(SPLIT_RULES_KEY, "true");
          setSplitRulesCompleted(true);
        }}
      />
    );
  }

  return <Dashboard onLogout={handleLogout} />;
}
