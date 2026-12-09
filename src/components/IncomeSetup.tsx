import { useState } from "react";
import { Wallet } from "lucide-react";
import api from "../lib/api";

interface IncomeSetupProps {
  onComplete: () => void;
}

export default function IncomeSetup({ onComplete }: IncomeSetupProps) {
  const [employerName, setEmployerName] = useState("Synapse");
  const [monthlySalary, setMonthlySalary] = useState("700000");
  const [paydayDay, setPaydayDay] = useState("25");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const salary = Number(monthlySalary);
    const payday = Number(paydayDay);

    if (!employerName.trim()) {
      setError("Please enter your employer name.");
      return;
    }

    if (!Number.isFinite(salary) || salary <= 0) {
      setError("Enter a valid monthly salary.");
      return;
    }

    if (!Number.isInteger(payday) || payday < 1 || payday > 31) {
      setError("Payday must be between 1 and 31.");
      return;
    }

    setLoading(true);

    try {
      await api.put("/setup/income", {
        employerName: employerName.trim(),
        monthlyAmount: Math.round(salary * 100),
        paydayDay: payday,
      });

      sessionStorage.setItem("paysplit_income_completed", "true");
      onComplete();
    } catch (err) {
      const apiError = err as {
        response?: { data?: { message?: string; error?: string } };
      };

      setError(
        apiError.response?.data?.message ||
          apiError.response?.data?.error ||
          "Unable to save your income information. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa] px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <Wallet size={27} />
        </div>

        <p className="text-sm font-semibold text-blue-600">Account setup</p>

        <h1 className="mt-2 text-2xl font-bold text-gray-900">
          Tell us about your income
        </h1>

        <p className="mt-2 text-sm leading-6 text-gray-500">
          Add your salary information so PaySplit can help you organise and
          allocate your income automatically.
        </p>

        <form onSubmit={handleSubmit} className="mt-7 space-y-5">
          <div>
            <label
              htmlFor="employer"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Employer name
            </label>

            <input
              id="employer"
              type="text"
              value={employerName}
              onChange={(event) => setEmployerName(event.target.value)}
              required
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="Enter employer name"
            />
          </div>

          <div>
            <label
              htmlFor="salary"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Monthly salary (₦)
            </label>

            <input
              id="salary"
              type="number"
              min="1"
              step="0.01"
              value={monthlySalary}
              onChange={(event) => setMonthlySalary(event.target.value)}
              required
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="700000"
            />
          </div>

          <div>
            <label
              htmlFor="payday"
              className="mb-2 block text-sm font-medium text-gray-700"
            >
              Payday (day of the month)
            </label>

            <input
              id="payday"
              type="number"
              min="1"
              max="31"
              step="1"
              value={paydayDay}
              onChange={(event) => setPaydayDay(event.target.value)}
              required
              className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="25"
            />

            <p className="mt-2 text-xs text-gray-400">
              For example, enter 25 for the 25th of every month.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Saving information..." : "Save and continue"}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-gray-400">
          Your income information will be saved securely.
        </p>
      </div>
    </main>
  );
}
