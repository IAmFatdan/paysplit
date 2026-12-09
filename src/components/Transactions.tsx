import { useCallback, useEffect, useState } from "react";
import api from "../lib/api";

type Transaction = {
  id: string;
  reference?: string;
  description?: string;
  narration?: string;
  type?: string;
  direction?: string;
  status?: string;
  amount: number;
  currency?: string;
  createdAt?: string;
  date?: string;
};

type DataObject = Record<string, unknown>;

type TransactionPage = {
  transactions: Transaction[];
  totalPages: number;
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

function getList(data: unknown): unknown[] {
  if (Array.isArray(data)) return data;
  if (!isDataObject(data)) return [];

  for (const key of ["transactions", "items", "results"]) {
    if (Array.isArray(data[key])) return data[key];
  }

  return [];
}

function getText(value: unknown, fallback = ""): string {
  if (typeof value === "string" && value) return value;
  if (typeof value === "number") return String(value);
  return fallback;
}

function parseTransaction(item: unknown): Transaction | null {
  if (!isDataObject(item)) return null;

  const amount = Number(item.amount ?? 0);

  return {
    id: getText(item.id ?? item._id ?? item.transactionId),
    reference: getText(item.reference ?? item.transactionReference) || undefined,
    description: getText(
      item.description ?? item.narration ?? item.title ?? item.type,
      "Transaction",
    ),
    narration: getText(item.narration) || undefined,
    type: getText(item.type) || undefined,
    direction: getText(item.direction) || undefined,
    status: getText(item.status) || undefined,
    amount: Number.isFinite(amount) ? amount : 0,
    currency: getText(item.currency, "NGN"),
    createdAt: getText(item.createdAt ?? item.created_at ?? item.date) || undefined,
    date: getText(item.date) || undefined,
  };
}

function getError(error: unknown): string {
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
        ) || "Unable to complete this request.",
      );
}

function formatMoney(amount: number, currency = "NGN") {
  return new Intl.NumberFormat("en-NG", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(amount / 100);
}

function formatDate(value?: string) {
  if (!value) return "Date unavailable";

  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleString("en-NG", {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export default function Transactions() {
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [page, setPage] = useState(1);
  const limit = 10;
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [direction, setDirection] = useState("");

  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");

  const [selected, setSelected] = useState<Transaction | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fetchTransactions = useCallback(
    async (requestedPage = page): Promise<TransactionPage> => {
      const response = await api.get<unknown>("/transactions", {
        params: {
          page: requestedPage,
          limit,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status ? { status } : {}),
          ...(direction ? { direction } : {}),
        },
      });

      const data = unwrap(response);
      const transactions = getList(data)
        .map(parseTransaction)
        .filter((item): item is Transaction => item !== null);
      const record = isDataObject(data) ? data : {};
      const pagination = isDataObject(record.pagination)
        ? record.pagination
        : {};
      const meta = isDataObject(record.meta) ? record.meta : {};
      const total = Number(
        record.totalPages ?? pagination.totalPages ?? meta.totalPages ?? 1,
      );

      return {
        transactions,
        totalPages: Number.isFinite(total) ? Math.max(1, total) : 1,
      };
    },
    [page, limit, search, status, direction],
  );

  const loadTransactions = useCallback(
    async (requestedPage = page) => {
      setLoading(true);
      setError("");

      try {
        const result = await fetchTransactions(requestedPage);
        setTransactions(result.transactions);
        setTotalPages(result.totalPages);
      } catch (err) {
        console.error("Transaction loading failed:", err);
        setError(getError(err));
      } finally {
        setLoading(false);
      }
    },
    [fetchTransactions, page],
  );

  useEffect(() => {
    let active = true;

    fetchTransactions()
      .then((result) => {
        if (!active) return;
        setTransactions(result.transactions);
        setTotalPages(result.totalPages);
      })
      .catch((err: unknown) => {
        if (active) {
          console.error("Transaction loading failed:", err);
          setError(getError(err));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [fetchTransactions]);

  async function viewDetails(id: string) {
    if (!id) return;

    setDetailLoading(true);
    setSelected(null);
    setError("");

    try {
      const response = await api.get<unknown>(`/transactions/${id}`);
      const data = unwrap(response);
      const detail = isDataObject(data) && isDataObject(data.transaction)
        ? data.transaction
        : data;
      const transaction = parseTransaction(detail);

      if (!transaction) {
        throw new Error("Transaction details were not returned.");
      }

      setSelected(transaction);
    } catch (err) {
      console.error("Transaction details failed:", err);
      setError(getError(err));
    } finally {
      setDetailLoading(false);
    }
  }

  async function exportTransactions() {
    setExporting(true);
    setError("");

    try {
      const response = await api.get<Blob>("/transactions/export", {
        params: {
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(status ? { status } : {}),
          ...(direction ? { direction } : {}),
        },
        responseType: "blob",
      });

      const blob = new Blob([response.data], {
        type: "text/csv;charset=utf-8;",
      });

      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "paysplit-transactions.csv";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Transaction export failed:", err);
      setError(getError(err));
    } finally {
      setExporting(false);
    }
  }

  function applySearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(1);
    loadTransactions(1);
  }

  const detail = selected;

  return (
    <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-semibold text-blue-600">ACTIVITY</p>
          <h2 className="mt-1 text-xl font-bold text-slate-900">
            Transaction history
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Review your salary allocations and account activity.
          </p>
        </div>

        <button
          type="button"
          onClick={exportTransactions}
          disabled={exporting}
          className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {exporting ? "Exporting..." : "Export CSV"}
        </button>
      </div>

      <form onSubmit={applySearch} className="mt-6 grid gap-3 sm:grid-cols-3">
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search transactions..."
          className="rounded-xl border border-slate-300 px-4 py-3 text-sm outline-none focus:border-blue-500"
        />

        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
        >
          <option value="">All statuses</option>
          <option value="successful">Successful</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
        </select>

        <select
          value={direction}
          onChange={(event) => {
            setDirection(event.target.value);
            setPage(1);
          }}
          className="rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm"
        >
          <option value="">All directions</option>
          <option value="credit">Money received</option>
          <option value="debit">Money sent</option>
        </select>

        <button
          type="submit"
          className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 sm:col-span-3"
        >
          Search transactions
        </button>
      </form>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loading ? (
        <p className="py-10 text-center text-sm text-slate-500">
          Loading transactions...
        </p>
      ) : transactions.length === 0 ? (
        <div className="py-12 text-center">
          <p className="font-semibold text-slate-700">No transactions found</p>
          <p className="mt-2 text-sm text-slate-500">
            Your transactions will appear here when activity is recorded.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[650px] text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="px-3 py-3">Description</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3">Direction</th>
                  <th className="px-3 py-3">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>

              <tbody>
                {transactions.map((transaction, index) => (
                  <tr
                    key={transaction.id || index}
                    className="border-b border-slate-100 text-sm"
                  >
                    <td className="px-3 py-4 font-medium text-slate-800">
                      {transaction.description}
                      {transaction.reference && (
                        <p className="mt-1 text-xs text-slate-400">
                          {transaction.reference}
                        </p>
                      )}
                    </td>

                    <td className="px-3 py-4 text-slate-500">
                      {formatDate(transaction.createdAt ?? transaction.date)}
                    </td>

                    <td className="px-3 py-4 capitalize text-slate-600">
                      {transaction.direction ?? "—"}
                    </td>

                    <td className="px-3 py-4 font-semibold text-slate-800">
                      {formatMoney(transaction.amount, transaction.currency)}
                    </td>

                    <td className="px-3 py-4">
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs capitalize text-slate-700">
                        {transaction.status ?? "Unknown"}
                      </span>
                    </td>

                    <td className="px-3 py-4">
                      <button
                        type="button"
                        onClick={() => viewDetails(transaction.id)}
                        disabled={!transaction.id}
                        className="font-semibold text-blue-600 hover:underline disabled:opacity-40"
                      >
                        Details
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-5 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page <= 1}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40"
            >
              Previous
            </button>

            <p className="text-sm text-slate-500">
              Page {page} of {totalPages}
            </p>

            <button
              type="button"
              onClick={() =>
                setPage((current) => Math.min(totalPages, current + 1))
              }
              disabled={page >= totalPages}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </>
      )}

      {detailLoading && (
        <p className="mt-5 text-sm text-slate-500">
          Loading transaction details...
        </p>
      )}

      {detail && (
        <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-slate-900">Transaction details</h3>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="text-sm font-semibold text-blue-700"
            >
              Close
            </button>
          </div>

          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <p className="text-slate-500">Description</p>
              <p className="mt-1 font-semibold text-slate-900">
                {detail.description ??
                  detail.narration ??
                  detail.type ??
                  "Transaction"}
              </p>
            </div>

            <div>
              <p className="text-slate-500">Amount</p>
              <p className="mt-1 font-semibold text-slate-900">
                {formatMoney(
                  Number(detail.amount ?? 0),
                  detail.currency ?? "NGN",
                )}
              </p>
            </div>

            <div>
              <p className="text-slate-500">Reference</p>
              <p className="mt-1 break-all font-medium text-slate-900">
                {detail.reference ?? "Not provided"}
              </p>
            </div>

            <div>
              <p className="text-slate-500">Status</p>
              <p className="mt-1 font-medium capitalize text-slate-900">
                {detail.status ?? "Unknown"}
              </p>
            </div>

            <div>
              <p className="text-slate-500">Date</p>
              <p className="mt-1 font-medium text-slate-900">
                {formatDate(detail.createdAt ?? detail.date)}
              </p>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
