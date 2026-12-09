import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";

type Destination = {
  id: string;
  name: string;
};

type Rule = {
  id: string;
  name: string;
  priority: number;
  destinationType: "wallet" | "beneficiary";
  walletId?: string;
  beneficiaryId?: string;
  method: "fixed" | "percentage";
  value: number;
  status?: string;
};

type DataObject = Record<string, unknown>;

type SplitRuleData = {
  rules: Rule[];
  wallets: Destination[];
  beneficiaries: Destination[];
};

function isDataObject(value: unknown): value is DataObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function unwrap(response: unknown): unknown {
  if (!isDataObject(response) || !("data" in response)) return response;

  const body = response.data;
  if (isDataObject(body) && body.data != null) return body.data;
  return body ?? response;
}

function getList(data: unknown, keys: string[]): unknown[] {
  if (Array.isArray(data)) return data;
  if (!isDataObject(data)) return [];

  for (const key of keys) {
    const value = data[key];
    if (Array.isArray(value)) return value;
  }

  return [];
}

function getText(value: unknown, fallback = ""): string {
  if (typeof value === "string" && value) return value;
  if (typeof value === "number") return String(value);
  return fallback;
}

function getNumber(value: unknown, fallback: number): number {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
}

function errorMessage(error: unknown): string {
  const response =
    isDataObject(error) && isDataObject(error.response)
      ? error.response
      : undefined;
  const data = response && isDataObject(response.data) ? response.data : {};
  const message = data.message;

  return Array.isArray(message)
    ? message.map(String).join(", ")
    : getText(
        message,
        getText(
          data.error,
          isDataObject(error) ? getText(error.message) : "",
        ) || "Something went wrong. Please try again.",
      );
}

function mapRules(data: unknown): Rule[] {
  const rules: Rule[] = [];

  for (const item of getList(data, ["rules", "items", "results"])) {
    if (!isDataObject(item)) continue;

    const destinationType = item.destinationType ?? item.destination_type;
    const method = item.method;

    if (
      (destinationType !== "wallet" && destinationType !== "beneficiary") ||
      (method !== "fixed" && method !== "percentage")
    ) {
      continue;
    }

    const walletId = getText(item.walletId ?? item.wallet_id);
    const beneficiaryId = getText(
      item.beneficiaryId ?? item.beneficiary_id,
    );
    const status = getText(item.status);

    rules.push({
      id: getText(item.id ?? item._id),
      name: getText(item.name, "Split rule"),
      priority: getNumber(item.priority, 1),
      destinationType,
      ...(walletId ? { walletId } : {}),
      ...(beneficiaryId ? { beneficiaryId } : {}),
      method,
      value: getNumber(item.value, 0),
      ...(status ? { status } : {}),
    });
  }

  return rules;
}

function mapDestinations(data: unknown, type: "wallet" | "beneficiary") {
  const items = getList(
    data,
    type === "wallet"
      ? ["wallets", "items", "results"]
      : ["beneficiaries", "items", "results"],
  );

  return items
    .filter(isDataObject)
    .map((item) => ({
      id: getText(item.id ?? item._id),
      name:
        type === "wallet"
          ? getText(item.name, "Unnamed wallet")
          : getText(
              item.accountName ?? item.account_name ?? item.name,
              "Beneficiary",
            ),
    }))
    .filter((item) => item.id);
}

function naira(value: number) {
  return `₦${value.toLocaleString("en-NG", {
    maximumFractionDigits: 2,
  })}`;
}

export default function SplitRules({ onComplete }: { onComplete: () => void }) {
  const [rules, setRules] = useState<Rule[]>([]);
  const [wallets, setWallets] = useState<Destination[]>([]);
  const [beneficiaries, setBeneficiaries] = useState<Destination[]>([]);

  const [name, setName] = useState("");
  const [destinationType, setDestinationType] = useState<
    "wallet" | "beneficiary"
  >("wallet");
  const [destinationId, setDestinationId] = useState("");
  const [method, setMethod] = useState<"fixed" | "percentage">("fixed");
  const [value, setValue] = useState("");
  const [priority, setPriority] = useState("1");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const destinations = destinationType === "wallet" ? wallets : beneficiaries;

  const fetchData = useCallback(async (): Promise<SplitRuleData> => {
    const [rulesResponse, walletsResponse, beneficiariesResponse] =
      await Promise.all([
        api.get<unknown>("/split-rules"),
        api.get<unknown>("/wallets"),
        api.get<unknown>("/beneficiaries"),
      ]);

    return {
      rules: mapRules(unwrap(rulesResponse)),
      wallets: mapDestinations(unwrap(walletsResponse), "wallet"),
      beneficiaries: mapDestinations(
        unwrap(beneficiariesResponse),
        "beneficiary",
      ),
    };
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await fetchData();
      setRules(data.rules);
      setWallets(data.wallets);
      setBeneficiaries(data.beneficiaries);
    } catch (err) {
      console.error("Split rules loading failed:", err);
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => {
    let active = true;

    fetchData()
      .then((data) => {
        if (!active) return;
        setRules(data.rules);
        setWallets(data.wallets);
        setBeneficiaries(data.beneficiaries);
      })
      .catch((err: unknown) => {
        if (active) {
          console.error("Split rules loading failed:", err);
          setError(errorMessage(err));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchData]);

  async function createRule(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const numericValue = Number(value);
    const numericPriority = Number(priority);

    if (!name.trim()) {
      setError("Enter a name for this rule.");
      return;
    }

    if (!destinationId) {
      setError("Select a destination.");
      return;
    }

    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      setError("Enter a valid allocation value greater than zero.");
      return;
    }

    if (method === "percentage" && numericValue > 100) {
      setError("Percentage cannot be greater than 100.");
      return;
    }

    if (
      !Number.isInteger(numericPriority) ||
      numericPriority < 1 ||
      numericPriority > 100
    ) {
      setError("Priority must be a whole number between 1 and 100.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        name: name.trim(),
        priority: numericPriority,
        destinationType,
        ...(destinationType === "wallet"
          ? { walletId: destinationId }
          : { beneficiaryId: destinationId }),
        method,
        value:
          method === "fixed" ? Math.round(numericValue * 100) : numericValue,
        status: "active",
      };

      await api.post("/split-rules", payload);

      setSuccess("Split rule created successfully.");
      setName("");
      setDestinationId("");
      setValue("");
      setPriority(String(rules.length + 2));

      await loadData();
    } catch (err) {
      console.error("Split rule creation failed:", err);
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  async function deleteRule(id: string) {
    if (!window.confirm("Are you sure you want to delete this split rule?")) {
      return;
    }

    setError("");
    setSuccess("");

    try {
      await api.delete(`/split-rules/${id}`);
      setSuccess("Split rule deleted.");
      await loadData();
    } catch (err) {
      console.error("Split rule deletion failed:", err);
      setError(errorMessage(err));
    }
  }

  function destinationName(rule: Rule) {
    if (rule.destinationType === "wallet") {
      return (
        wallets.find((item) => item.id === rule.walletId)?.name ?? "Wallet"
      );
    }

    return (
      beneficiaries.find((item) => item.id === rule.beneficiaryId)?.name ??
      "Beneficiary"
    );
  }

  if (loading) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6">
        <p className="text-slate-600">Loading split rules...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <header className="mb-8">
          <p className="text-sm font-semibold text-blue-600">
            PAYSplit · SALARY AUTOMATION
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">
            Set up your split rules
          </h1>
          <p className="mt-2 text-slate-600">
            Decide how much of your salary goes to each wallet or beneficiary.
          </p>
        </header>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-xl font-semibold text-slate-900">
            Create a split rule
          </h2>

          <form onSubmit={createRule} className="mt-5 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Rule name
              </label>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Monthly emergency savings"
                required
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Destination type
                </label>
                <select
                  value={destinationType}
                  onChange={(event) => {
                    setDestinationType(
                      event.target.value as "wallet" | "beneficiary",
                    );
                    setDestinationId("");
                  }}
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3"
                >
                  <option value="wallet">My wallet</option>
                  <option value="beneficiary">Beneficiary</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Select destination
                </label>
                <select
                  value={destinationId}
                  onChange={(event) => setDestinationId(event.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3"
                >
                  <option value="">Choose destination</option>
                  {destinations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                {destinations.length === 0 && (
                  <p className="mt-2 text-xs text-amber-700">
                    No destinations found. Add a wallet or beneficiary first.
                  </p>
                )}
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  Allocation method
                </label>
                <select
                  value={method}
                  onChange={(event) =>
                    setMethod(event.target.value as "fixed" | "percentage")
                  }
                  className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3"
                >
                  <option value="fixed">Fixed amount (₦)</option>
                  <option value="percentage">Percentage (%)</option>
                </select>
              </div>

              <div>
                <label className="mb-2 block text-sm font-medium text-slate-700">
                  {method === "fixed" ? "Amount in naira" : "Percentage"}
                </label>
                <input
                  type="number"
                  min="0.01"
                  max={method === "percentage" ? "100" : undefined}
                  step={method === "percentage" ? "0.01" : "0.01"}
                  value={value}
                  onChange={(event) => setValue(event.target.value)}
                  placeholder={method === "fixed" ? "30000" : "20"}
                  required
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700">
                Execution priority (1–100)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                step="1"
                value={priority}
                onChange={(event) => setPriority(event.target.value)}
                required
                className="w-full rounded-xl border border-slate-300 px-4 py-3 outline-none focus:border-blue-500"
              />
              <p className="mt-1 text-xs text-slate-500">
                Lower numbers are processed first.
              </p>
            </div>

            {method === "fixed" && value && Number(value) > 0 && (
              <p className="text-sm text-slate-600">
                Allocation: <strong>{naira(Number(value))}</strong>
              </p>
            )}

            {method === "percentage" && value && Number(value) > 0 && (
              <p className="text-sm text-slate-600">
                Allocation: <strong>{value}%</strong> of the applicable balance.
              </p>
            )}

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
              disabled={saving || destinations.length === 0}
              className="w-full rounded-xl bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? "Creating rule..." : "Create split rule"}
            </button>
          </form>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-xl font-semibold text-slate-900">
              Your split rules ({rules.length})
            </h2>
            <button
              type="button"
              onClick={loadData}
              className="text-sm font-medium text-blue-600"
            >
              Refresh
            </button>
          </div>

          {rules.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">
              No split rules created yet. Add your first rule above.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {rules.map((rule, index) => (
                <div
                  key={rule.id || index}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{rule.name}</p>
                    <p className="mt-1 text-sm text-slate-500">
                      {rule.destinationType === "wallet"
                        ? "Wallet"
                        : "Beneficiary"}
                      {" · "}
                      {destinationName(rule)}
                    </p>
                    <p className="mt-1 text-sm font-medium text-blue-600">
                      {rule.method === "fixed"
                        ? naira(rule.value / 100)
                        : `${rule.value}%`}
                      {" · Priority "}
                      {rule.priority}
                    </p>
                    {rule.status && (
                      <p className="mt-1 text-xs text-slate-400">
                        Status: {rule.status}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => deleteRule(rule.id)}
                    disabled={!rule.id}
                    className="rounded-lg border border-red-200 px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 disabled:opacity-40"
                  >
                    Delete
                  </button>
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
