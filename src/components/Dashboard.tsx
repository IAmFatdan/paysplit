import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  RefreshCw,
  Wallet,
  AlertCircle,
  LogOut,
} from "lucide-react";
import api from "../lib/api";
import Transactions from "./Transactions";

type DataObject = Record<string, unknown>;

interface DashboardData {
  summary?: DataObject;
  wallets?: DataObject[];
  transactions?: DataObject[];
  error: string;
}

interface DashboardProps {
  onLogout?: () => void;
}

const isDataObject = (value: unknown): value is DataObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const money = (value: unknown) => {
  const amount = Number(value ?? 0);

  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency: "NGN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount / 100 : 0);
};

const getPayload = (response: { data: unknown }): unknown => {
  const responseData = response.data;

  if (isDataObject(responseData) && "data" in responseData) {
    return responseData.data ?? {};
  }

  return responseData ?? {};
};

const getList = (payload: unknown, keys: string[]): DataObject[] => {
  if (Array.isArray(payload)) return payload.filter(isDataObject);
  if (!isDataObject(payload)) return [];

  for (const key of keys) {
    const value = payload[key];

    if (Array.isArray(value)) {
      return value.filter(isDataObject);
    }

    const nestedData = payload.data;

    if (isDataObject(nestedData) && Array.isArray(nestedData[key])) {
      return nestedData[key].filter(isDataObject);
    }
  }

  return [];
};

const getNumber = (object: DataObject, keys: string[]) => {
  for (const key of keys) {
    const value = object?.[key];

    if (value !== undefined && value !== null && value !== "") {
      const number = Number(value);
      if (Number.isFinite(number)) return number;
    }
  }

  return 0;
};

const getText = (object: DataObject, keys: string[], fallback = "") => {
  for (const key of keys) {
    const value = object?.[key];

    if (value !== undefined && value !== null && value !== "") {
      return String(value);
    }
  }

  return fallback;
};

const formatDate = (value: unknown) => {
  if (!value) return "Date unavailable";

  const date = new Date(String(value));

  if (Number.isNaN(date.getTime())) return "Date unavailable";

  return date.toLocaleDateString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export function Dashboard({ onLogout }: DashboardProps) {
  const [summary, setSummary] = useState<DataObject>({});
  const [wallets, setWallets] = useState<DataObject[]>([]);
  const [transactions, setTransactions] = useState<DataObject[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(async (): Promise<DashboardData> => {
    const results = await Promise.allSettled([
      api.get("/dashboard/summary"),
      api.get("/wallets"),
      api.get("/transactions", {
        params: { page: 1, limit: 5 },
      }),
    ]);

    const [summaryResult, walletsResult, transactionsResult] = results;
    const errors: string[] = [];
    const data: DashboardData = { error: "" };

    if (summaryResult.status === "fulfilled") {
      const payload = getPayload(summaryResult.value);
      data.summary = isDataObject(payload) ? payload : {};
    } else {
      errors.push("Dashboard summary");
    }

    if (walletsResult.status === "fulfilled") {
      data.wallets = getList(getPayload(walletsResult.value), [
        "wallets",
        "items",
        "results",
      ]);
    } else {
      errors.push("Wallets");
    }

    if (transactionsResult.status === "fulfilled") {
      data.transactions = getList(getPayload(transactionsResult.value), [
        "transactions",
        "items",
        "results",
      ]);
    } else {
      errors.push("Transactions");
    }

    if (errors.length > 0) {
      data.error = `Some account information could not be loaded: ${errors.join(
        ", ",
      )}. Please refresh or try again.`;
    }

    return data;
  }, []);

  const refreshDashboard = useCallback(async () => {
    setRefreshing(true);
    setError("");

    try {
      const data = await fetchDashboard();

      if (data.summary) setSummary(data.summary);
      if (data.wallets) setWallets(data.wallets);
      if (data.transactions) setTransactions(data.transactions);

      setError(data.error);
    } catch {
      setError(
        "Unable to load your dashboard. Please check your connection and try again.",
      );
    } finally {
      setRefreshing(false);
    }
  }, [fetchDashboard]);

  useEffect(() => {
    let active = true;

    fetchDashboard()
      .then((data) => {
        if (!active) return;

        if (data.summary) setSummary(data.summary);
        if (data.wallets) setWallets(data.wallets);
        if (data.transactions) setTransactions(data.transactions);

        setError(data.error);
      })
      .catch(() => {
        if (active) {
          setError(
            "Unable to load your dashboard. Please check your connection and try again.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchDashboard]);

  // Actual nested API response objects
  const salaryAccount = isDataObject(summary.salaryAccount)
    ? summary.salaryAccount
    : {};

  const income = isDataObject(summary.income) ? summary.income : {};

  const splitAllocation = isDataObject(summary.splitAllocation)
    ? summary.splitAllocation
    : {};

  // Calculate actual wallet balance from the wallet records
  const totalBalance = wallets.reduce(
    (total, wallet) => total + getNumber(wallet, ["balance", "currentBalance"]),
    0,
  );

  // Expected monthly salary is not actual money received
  const monthlySalary = getNumber(income, ["monthlyAmount"]);

  const salaryAccountBalance = getNumber(salaryAccount, ["balance"]);

  const totalAllocated = getNumber(splitAllocation, ["amount"]);

  const user = isDataObject(summary.user) ? summary.user : summary;
  const userName = getText(user, ["firstName", "name"], "there");

  const walletCount = wallets.length;

  const greeting = (() => {
    const hour = new Date().getHours();

    if (hour < 12) return "Good morning";
    if (hour < 17) return "Good afternoon";
    return "Good evening";
  })();

  const handleLogout = () => {
    if (onLogout) {
      onLogout();
    } else {
      sessionStorage.removeItem("paysplit_token");
      window.location.reload();
    }
  };

  return (
    <main className="min-h-screen bg-[#f7f8fa] px-5 py-9 text-[#17191d] md:px-9">
      <div className="mx-auto max-w-7xl space-y-7">
        {/* Header */}
        <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm text-gray-500">Welcome back,</p>

            <h1 className="mt-1 text-3xl font-semibold tracking-tight">
              {greeting}, {userName}!
            </h1>

            <p className="mt-2 text-sm text-gray-400">
              Here's what's happening with your money.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              onClick={refreshDashboard}
              disabled={loading || refreshing}
              className="flex items-center justify-center gap-2 rounded-xl bg-[#279df2] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-600 disabled:opacity-60"
            >
              <RefreshCw
                size={17}
                className={refreshing ? "animate-spin" : ""}
              />
              {refreshing ? "Refreshing..." : "Refresh dashboard"}
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-white px-5 py-3 text-sm font-semibold text-gray-600 transition hover:border-gray-300 hover:bg-gray-50"
            >
              <LogOut size={17} />
              Sign out
            </button>
          </div>
        </header>

        {/* Error state */}
        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
          >
            <AlertCircle size={19} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-semibold">Some information is unavailable</p>
              <p className="mt-1">{error}</p>
            </div>
          </div>
        )}

        {/* Summary cards */}
        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl bg-[#101e2c] p-6 text-white shadow-sm">
            <p className="text-sm text-gray-300">Total wallet balance</p>

            <h2 className="mt-7 text-3xl font-semibold tracking-tight">
              {loading ? "Loading..." : money(totalBalance)}
            </h2>

            <p className="mt-3 text-xs text-gray-400">
              Across {walletCount} wallets
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6">
            <p className="text-sm text-gray-500">Expected monthly salary</p>

            <h2 className="mt-7 text-2xl font-semibold">
              {loading ? "Loading..." : money(monthlySalary)}
            </h2>

            <p className="mt-3 text-xs text-gray-400">
              Your configured salary from{" "}
              {getText(income, ["employerName"], "your employer")}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6">
            <p className="text-sm text-gray-500">Salary account balance</p>

            <h2 className="mt-7 text-2xl font-semibold">
              {loading ? "Loading..." : money(salaryAccountBalance)}
            </h2>

            <p className="mt-3 text-xs text-gray-400 capitalize">
              {getText(
                salaryAccount,
                ["status"],
                "Account unavailable",
              ).replaceAll("_", " ")}
            </p>
          </div>

          <div className="rounded-2xl border border-gray-100 bg-white p-6">
            <div className="flex items-center justify-between">
              <p className="text-sm text-gray-500">Total allocated</p>

              <span className="rounded-xl bg-blue-50 p-3 text-blue-600">
                <Wallet size={19} />
              </span>
            </div>

            <h2 className="mt-7 text-2xl font-semibold">
              {loading ? "Loading..." : money(totalAllocated)}
            </h2>

            <p className="mt-3 text-xs text-gray-400">
              Across your active split rules
            </p>
          </div>
        </section>

        {/* Wallets */}
        <section className="rounded-2xl border border-gray-100 bg-white p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold">My wallets</h2>

              <p className="mt-1 text-xs text-gray-400">
                Your money, divided by purpose
              </p>
            </div>

            <span className="rounded-lg bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-600">
              {walletCount} wallets
            </span>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-gray-400">
              Loading your wallets...
            </div>
          ) : wallets.length === 0 ? (
            <div className="py-10 text-center">
              <div className="mx-auto w-fit rounded-full bg-gray-50 p-4 text-gray-400">
                <Wallet size={24} />
              </div>

              <p className="mt-3 text-sm font-medium">No wallets found</p>

              <p className="mt-1 text-xs text-gray-400">
                Your wallets will appear here once you create them.
              </p>
            </div>
          ) : (
            <div className="mt-6 space-y-6">
              {wallets.map((wallet, index) => {
                const name = getText(
                  wallet,
                  ["name", "walletName", "title"],
                  `Wallet ${index + 1}`,
                );

                const balance = getNumber(wallet, [
                  "balance",
                  "currentBalance",
                ]);

                const target = getNumber(wallet, [
                  "targetAmount",
                  "goalAmount",
                ]);

                const progress =
                  target > 0 ? Math.min((balance / target) * 100, 100) : 0;

                const walletKey = getText(wallet, ["id", "_id"], name);

                const accentHex = getText(wallet, ["accentHex"], "#279df2");

                return (
                  <div key={walletKey}>
                    <div className="mb-2 flex flex-wrap justify-between gap-3 text-sm">
                      <span className="font-medium">{name}</span>
                      <span className="text-gray-500">{money(balance)}</span>
                    </div>

                    <div className="h-2 overflow-hidden rounded-full bg-gray-100">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${progress}%`,
                          backgroundColor: accentHex,
                        }}
                      />
                    </div>

                    {target > 0 && (
                      <p className="mt-2 text-xs text-gray-400">
                        {progress.toFixed(0)}% of {money(target)} target
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent transactions */}
        <section className="rounded-2xl border border-gray-100 bg-white p-6">
          <h2 className="font-semibold">Recent transactions</h2>

          <p className="mt-1 text-xs text-gray-400">
            Your latest account activity
          </p>

          {loading ? (
            <div className="py-10 text-center text-sm text-gray-400">
              Loading transactions...
            </div>
          ) : transactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <div className="rounded-full bg-gray-50 p-4 text-gray-400">
                <ArrowLeftRight size={23} />
              </div>

              <p className="mt-3 text-sm font-medium">
                No transactions to display
              </p>

              <p className="mt-1 text-xs text-gray-400">
                Your recent activity will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-5 divide-y divide-gray-100">
              {transactions.map((transaction, index) => {
                const description = getText(
                  transaction,
                  ["description", "narration", "title", "reference"],
                  "Account transaction",
                );

                const amount = getNumber(transaction, ["amount", "value"]);

                const type = getText(
                  transaction,
                  ["type", "direction"],
                  "",
                ).toLowerCase();

                const isCredit =
                  type.includes("credit") ||
                  type.includes("income") ||
                  type.includes("deposit") ||
                  type.includes("inflow");

                const date = getText(transaction, [
                  "createdAt",
                  "transactionDate",
                  "date",
                ]);

                const status = getText(transaction, ["status"], "Unknown");

                const transactionKey = getText(
                  transaction,
                  ["id", "_id"],
                  String(index),
                );

                return (
                  <div
                    key={transactionKey}
                    className="flex flex-wrap items-center justify-between gap-4 py-4"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`rounded-xl p-3 ${
                          isCredit
                            ? "bg-green-50 text-green-600"
                            : "bg-blue-50 text-blue-600"
                        }`}
                      >
                        {isCredit ? (
                          <ArrowDownLeft size={19} />
                        ) : (
                          <ArrowLeftRight size={19} />
                        )}
                      </div>

                      <div>
                        <p className="text-sm font-medium">{description}</p>

                        <p className="mt-1 text-xs text-gray-400">
                          {formatDate(date)}
                        </p>
                      </div>
                    </div>

                    <div className="text-right">
                      <p className="text-sm font-semibold">
                        {isCredit ? "+" : "-"}
                        {money(amount)}
                      </p>

                      <p className="mt-1 text-xs capitalize text-gray-400">
                        {status.replaceAll("_", " ")}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Full transaction history */}
        <Transactions />
      </div>
    </main>
  );
}
