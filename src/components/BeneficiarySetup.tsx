import { useEffect, useState } from "react";
import api from "../lib/api";

type Bank = {
  code: string;
  name: string;
};

type Category = {
  id: string;
  name: string;
};

type Beneficiary = {
  id: string;
  accountName: string;
  accountNumber: string;
  bankName: string;
  narration?: string;
};

type DataObject = Record<string, unknown>;

function isDataObject(value: unknown): value is DataObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function getPayload(response: unknown): unknown {
  if (!isDataObject(response) || !("data" in response)) return response;

  const body = response.data;
  if (isDataObject(body) && body.data != null) return body.data;
  return body ?? response;
}

function getList(payload: unknown, keys: string[]): unknown[] {
  if (Array.isArray(payload)) return payload;
  if (!isDataObject(payload)) return [];

  for (const key of keys) {
    const value = payload[key];
    if (Array.isArray(value)) return value;
  }

  return [];
}

function getText(values: unknown[], fallback = ""): string {
  const value = values.find(
    (item) => item !== undefined && item !== null && item !== "",
  );
  return value === undefined ? fallback : String(value);
}

function mapBeneficiaries(items: unknown[]): Beneficiary[] {
  return items.filter(isDataObject).map((item) => {
    const bank = isDataObject(item.bank) ? item.bank : {};

    return {
      id: getText([item.id, item._id]),
      accountName: getText(
        [item.accountName, item.account_name, item.name],
        "Beneficiary",
      ),
      accountNumber: getText([item.accountNumber, item.account_number]),
      bankName: getText([item.bankName, bank.name]),
      narration: getText([item.narration]),
    };
  });
}

function getError(error: unknown): string {
  if (isDataObject(error) && isDataObject(error.response)) {
    const data = error.response.data;
    if (isDataObject(data)) {
      const message = data.message;
      if (Array.isArray(message)) {
        return message.map(String).join(", ");
      }
      if (typeof message === "string" && message) return message;
      if (typeof data.error === "string" && data.error) return data.error;
    }

    if (typeof error.message === "string" && error.message) {
      return error.message;
    }
  }

  return error instanceof Error && error.message
    ? error.message
    : "Something went wrong. Please try again.";
}

export default function BeneficiarySetup({
  onComplete,
}: {
  onComplete: () => void;
}) {
  const [banks, setBanks] = useState<Bank[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Beneficiary[]>([]);

  const [bankCode, setBankCode] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [narration, setNarration] = useState("");

  const [accountName, setAccountName] = useState("");
  const [resolved, setResolved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [resolving, setResolving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setError("");

      try {
        const [bankResponse, categoryResponse, beneficiaryResponse] =
          await Promise.all([
            api.get("/banks"),
            api.get("/categories"),
            api.get("/beneficiaries"),
          ]);

        const bankData = getPayload(bankResponse);
        const categoryData = getPayload(categoryResponse);
        const beneficiaryData = getPayload(beneficiaryResponse);

        const bankList = getList(bankData, ["banks", "items", "results"]);
        const categoryList = getList(categoryData, [
          "categories",
          "items",
          "results",
        ]);
        const beneficiaryList = getList(beneficiaryData, [
          "beneficiaries",
          "items",
          "results",
        ]);

        setBanks(
          bankList
            .filter(isDataObject)
            .map((bank) => ({
              code: getText([
                bank.code,
                bank.bankCode,
                bank.bank_code,
                bank.id,
              ]),
              name: getText([bank.name, bank.bankName, bank.label]),
            }))
            .filter((bank) => bank.code && bank.name),
        );

        setCategories(
          categoryList
            .filter(isDataObject)
            .map((category) => ({
              id: getText([category.id, category._id]),
              name: getText([category.name, category.title]),
            }))
            .filter((category) => category.id && category.name),
        );

        setBeneficiaries(mapBeneficiaries(beneficiaryList));
      } catch (err) {
        console.error("Beneficiary setup loading failed:", err);
        setError(getError(err));
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, []);

  function resetResolution() {
    setResolved(false);
    setAccountName("");
    setSuccess("");
  }

  async function resolveAccount() {
    setError("");
    setSuccess("");

    if (!bankCode || !/^\d{10}$/.test(accountNumber)) {
      setError("Select a bank and enter a valid 10-digit account number.");
      return;
    }

    setResolving(true);

    try {
      const response = await api.post("/beneficiaries/resolve", {
        bankCode,
        accountNumber,
      });

      const data = getPayload(response);
      const account = isDataObject(data) ? data : {};
      const accountData = isDataObject(account.account) ? account.account : {};
      const name = getText([
        account.accountName,
        account.account_name,
        account.name,
        accountData.name,
      ]);

      if (!name) {
        throw new Error("The bank did not return an account name.");
      }

      setAccountName(name);
      setResolved(true);
      setSuccess("Account name verified successfully.");
    } catch (err) {
      console.error("Account resolution failed:", err);
      setError(getError(err));
      setResolved(false);
    } finally {
      setResolving(false);
    }
  }

  async function addBeneficiary(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!resolved) {
      setError("Please verify the account details before saving.");
      return;
    }

    if (!categoryId) {
      setError("Please select a beneficiary category.");
      return;
    }

    setSaving(true);

    try {
      await api.post("/beneficiaries", {
        bankCode,
        accountNumber,
        categoryId,
        ...(narration.trim() ? { narration: narration.trim() } : {}),
      });

      const refreshed = await api.get("/beneficiaries");
      const data = getPayload(refreshed);
      const list = getList(data, ["beneficiaries", "items", "results"]);
      setBeneficiaries(mapBeneficiaries(list));

      setBankCode("");
      setAccountNumber("");
      setCategoryId("");
      setNarration("");
      setAccountName("");
      setResolved(false);
      setSuccess("Beneficiary added successfully.");
    } catch (err) {
      console.error("Beneficiary creation failed:", err);
      setError(getError(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <p className="text-slate-600">Loading beneficiary setup...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-3xl">
        <div className="mb-8">
          <p className="text-sm font-semibold text-blue-600">
            PAYSplit · ACCOUNT SETUP
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Add beneficiaries
          </h1>
          <p className="mt-2 text-slate-600">
            Add the people or accounts you want to send money to through your
            salary split rules.
          </p>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            New beneficiary
          </h2>

          <form onSubmit={addBeneficiary} className="mt-5 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Bank
              </label>
              <select
                value={bankCode}
                onChange={(event) => {
                  setBankCode(event.target.value);
                  resetResolution();
                }}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
              >
                <option value="">Select a bank</option>
                {banks.map((bank) => (
                  <option key={bank.code} value={bank.code}>
                    {bank.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Account number
              </label>
              <input
                value={accountNumber}
                onChange={(event) => {
                  setAccountNumber(
                    event.target.value.replace(/\D/g, "").slice(0, 10),
                  );
                  resetResolution();
                }}
                inputMode="numeric"
                maxLength={10}
                placeholder="Enter 10-digit account number"
                required
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <button
              type="button"
              onClick={resolveAccount}
              disabled={resolving || !bankCode || accountNumber.length !== 10}
              className="w-full rounded-xl border border-blue-600 px-4 py-3 font-semibold text-blue-600 hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {resolving ? "Verifying account..." : "Verify account"}
            </button>

            {resolved && (
              <div className="rounded-xl bg-green-50 p-4">
                <p className="text-xs font-medium uppercase text-green-700">
                  Verified account name
                </p>
                <p className="mt-1 font-semibold text-green-900">
                  {accountName}
                </p>
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Category
              </label>
              <select
                value={categoryId}
                onChange={(event) => setCategoryId(event.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-blue-500"
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Narration (optional)
              </label>
              <input
                value={narration}
                onChange={(event) => setNarration(event.target.value)}
                placeholder="e.g. Monthly family support"
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            {success && (
              <p
                role="status"
                className="rounded-xl bg-green-50 p-3 text-sm text-green-700"
              >
                {success}
              </p>
            )}

            <button
              type="submit"
              disabled={saving || !resolved}
              className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Saving beneficiary..." : "Add beneficiary"}
            </button>
          </form>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-slate-900">
            Saved beneficiaries ({beneficiaries.length})
          </h2>

          {beneficiaries.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              No beneficiaries have been added yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {beneficiaries.map((item, index) => (
                <div key={item.id || index} className="py-4">
                  <p className="font-semibold text-slate-900">
                    {item.accountName}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {item.bankName} · {item.accountNumber}
                  </p>
                  {item.narration && (
                    <p className="mt-1 text-xs text-slate-400">
                      {item.narration}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        <button
          type="button"
          onClick={onComplete}
          className="mt-6 w-full rounded-xl bg-slate-900 px-4 py-3 font-semibold text-white hover:bg-slate-800"
        >
          Continue to dashboard
        </button>
      </div>
    </main>
  );
}
