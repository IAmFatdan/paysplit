import { useEffect, useState } from "react";
import { Wallet, Plus, Trash2 } from "lucide-react";
import api from "../lib/api";

interface WalletSetupProps {
  onComplete: () => void;
}

interface Category {
  id: string;
  name: string;
}

interface WalletDraft {
  name: string;
  categoryId: string;
  accentColor: string;
  targetAmount: string;
}

type DataObject = Record<string, unknown>;

const initialWallet = (): WalletDraft => ({
  name: "",
  categoryId: "",
  accentColor: "#279df2",
  targetAmount: "",
});

const isDataObject = (value: unknown): value is DataObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getPayload = (response: { data: unknown }): unknown => {
  const data = response.data;
  return isDataObject(data) ? (data.data ?? data) : (data ?? {});
};

const getList = (payload: unknown, keys: string[]): unknown[] => {
  if (Array.isArray(payload)) return payload;
  if (!isDataObject(payload)) return [];

  for (const key of keys) {
    const value = payload[key];
    if (Array.isArray(value)) return value;
  }

  return [];
};

const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (!isDataObject(error) || !isDataObject(error.response)) return fallback;

  const data = error.response.data;
  if (!isDataObject(data)) return fallback;

  const message = data.message ?? data.error;
  return typeof message === "string" && message ? message : fallback;
};

export default function WalletSetup({ onComplete }: WalletSetupProps) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [colors, setColors] = useState<string[]>([
    "green",
    "orange",
    "purple",
    "blue",
    "red",
    "yellow",
    "teal",
    "pink",
  ]);

  const [wallets, setWallets] = useState<WalletDraft[]>([initialWallet()]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const loadOptions = async () => {
      try {
        const [categoryResponse, colorResponse] = await Promise.all([
          api.get<unknown>("/categories"),
          api.get<unknown>("/wallets/accent-colors"),
        ]);

        const categoryPayload = getPayload(categoryResponse);
        const categoryList = getList(categoryPayload, [
          "categories",
          "items",
          "results",
        ]);

        const mappedCategories = categoryList
          .filter(isDataObject)
          .map((item) => ({
            id: String(item.id ?? item._id ?? ""),
            name: String(item.name ?? item.title ?? ""),
          }))
          .filter((item) => item.id && item.name);

        setCategories(mappedCategories);

        const colorPayload = getPayload(colorResponse);
        const colorList = getList(colorPayload, [
          "colors",
          "accentColors",
          "items",
          "results",
        ]);

        const allowedColors = [
          "green",
          "orange",
          "purple",
          "blue",
          "red",
          "yellow",
          "teal",
          "pink",
        ];

        const mappedColors = colorList
          .map((item) => {
            if (typeof item === "string") return item;
            if (!isDataObject(item)) return null;
            return item.name ?? item.color ?? item.value;
          })
          .filter(
            (color): color is string =>
              typeof color === "string" &&
              allowedColors.includes(color.toLowerCase()),
          )
          .map((color) => color.toLowerCase());

        if (mappedColors.length > 0) {
          setColors(mappedColors);
        }
      } catch (err) {
        setError(
          getApiErrorMessage(
            err,
            "Unable to load wallet categories. Please refresh and try again.",
          ),
        );
      } finally {
        setLoading(false);
      }
    };

    loadOptions();
  }, []);

  const updateWallet = (
    index: number,
    field: keyof WalletDraft,
    value: string,
  ) => {
    setWallets((current) =>
      current.map((wallet, i) =>
        i === index ? { ...wallet, [field]: value } : wallet,
      ),
    );
  };

  const addWallet = () => {
    setWallets((current) => [...current, initialWallet()]);
  };

  const removeWallet = (index: number) => {
    setWallets((current) => current.filter((_, i) => i !== index));
  };

  const submitWallets = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (categories.length === 0) {
      setError("No wallet categories are available.");
      return;
    }

    for (const wallet of wallets) {
      if (!wallet.name.trim()) {
        setError("Please enter a name for every wallet.");
        return;
      }

      if (!wallet.categoryId) {
        setError("Please select a category for every wallet.");
        return;
      }

      if (
        wallet.targetAmount &&
        (!Number.isFinite(Number(wallet.targetAmount)) ||
          Number(wallet.targetAmount) <= 0)
      ) {
        setError("Enter a valid target amount or leave it empty.");
        return;
      }
    }

    setSaving(true);

    try {
      for (const wallet of wallets) {
        await api.post("/wallets", {
          name: wallet.name.trim(),
          categoryId: wallet.categoryId,
          accentColor: wallet.accentColor,
          ...(wallet.targetAmount
            ? {
                targetAmount: Math.round(Number(wallet.targetAmount) * 100),
              }
            : {}),
        });
      }

      sessionStorage.setItem("paysplit_wallet_setup_completed", "true");

      onComplete();
    } catch (err) {
      setError(
        getApiErrorMessage(
          err,
          "Unable to create your wallets. Please check your entries and try again.",
        ),
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f7f8fa]">
        <p className="text-sm text-gray-500">Loading wallet categories...</p>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f7f8fa] px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
            <Wallet size={28} />
          </div>

          <p className="text-sm font-semibold text-blue-600">Account setup</p>

          <h1 className="mt-2 text-2xl font-bold text-gray-900">
            Create your wallets
          </h1>

          <p className="mt-2 text-sm leading-6 text-gray-500">
            Organise your salary into separate wallets for your savings and
            everyday expenses.
          </p>
        </div>

        <form onSubmit={submitWallets} className="space-y-5">
          {wallets.map((wallet, index) => (
            <section
              key={index}
              className="rounded-2xl border border-gray-100 bg-white p-5 shadow-sm sm:p-6"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-semibold text-gray-900">
                  Wallet {index + 1}
                </h2>

                {wallets.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeWallet(index)}
                    className="flex items-center gap-1 text-xs font-medium text-red-500 hover:text-red-700"
                  >
                    <Trash2 size={15} />
                    Remove
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <div>
                  <label
                    htmlFor={`wallet-name-${index}`}
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Wallet name
                  </label>

                  <input
                    id={`wallet-name-${index}`}
                    value={wallet.name}
                    onChange={(event) =>
                      updateWallet(index, "name", event.target.value)
                    }
                    required
                    placeholder="e.g. Emergency Fund"
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                  />
                </div>

                <div>
                  <label
                    htmlFor={`wallet-category-${index}`}
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Wallet category
                  </label>

                  <select
                    id={`wallet-category-${index}`}
                    value={wallet.categoryId}
                    onChange={(event) =>
                      updateWallet(index, "categoryId", event.target.value)
                    }
                    required
                    className="w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-sm outline-none focus:border-blue-500"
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
                  <label className="mb-2 block text-sm font-medium text-gray-700">
                    Wallet colour
                  </label>

                  <div className="flex flex-wrap gap-3">
                    {colors.map((color) => (
                      <button
                        key={color}
                        type="button"
                        aria-label={`Select ${color} wallet colour`}
                        aria-pressed={wallet.accentColor === color}
                        onClick={() =>
                          updateWallet(index, "accentColor", color)
                        }
                        className={`h-9 w-9 rounded-full border-2 transition ${
                          wallet.accentColor === color
                            ? "border-gray-900 ring-2 ring-blue-200"
                            : "border-white"
                        }`}
                        style={{
                          backgroundColor: {
                            green: "#16a085",
                            orange: "#e67e22",
                            purple: "#8e44ad",
                            blue: "#279df2",
                            red: "#e74c3c",
                            yellow: "#f1c40f",
                            teal: "#008b8b",
                            pink: "#e84393",
                          }[color],
                        }}
                      />
                    ))}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`wallet-target-${index}`}
                    className="mb-2 block text-sm font-medium text-gray-700"
                  >
                    Savings target (₦) — optional
                  </label>

                  <input
                    id={`wallet-target-${index}`}
                    type="number"
                    min="0"
                    step="0.01"
                    value={wallet.targetAmount}
                    onChange={(event) =>
                      updateWallet(index, "targetAmount", event.target.value)
                    }
                    placeholder="e.g. 500000"
                    className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm outline-none focus:border-blue-500"
                  />
                </div>
              </div>
            </section>
          ))}

          <button
            type="button"
            onClick={addWallet}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-blue-300 bg-blue-50 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-100"
          >
            <Plus size={17} />
            Add another wallet
          </button>

          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving || categories.length === 0}
            className="w-full rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? "Creating wallets..." : "Create wallets and continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
