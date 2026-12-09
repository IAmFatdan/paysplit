import { useState } from "react";
import api from "../lib/api";

interface KycPageProps {
  onComplete: () => void;
}

type Stage = "liveness" | "complete";

export default function KycPage({ onComplete }: KycPageProps) {
  const [stage, setStage] = useState<Stage>("liveness");
  const [selfie, setSelfie] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const handleSelfieChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];

    if (!file) {
      setSelfie(null);
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image file.");
      setSelfie(null);
      return;
    }

    setError("");
    setSelfie(file);
  };

  const submitLiveness = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selfie) {
      setError("Please select a selfie before continuing.");
      return;
    }

    setLoading(true);
    setError("");
    setSuccess("");

    try {
      const formData = new FormData();
      formData.append("selfie", selfie);

      await api.post("/kyc/liveness", formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      const response = await api.get("/kyc/status");
      const livenessStatus = response.data?.steps?.liveness?.status;

      if (livenessStatus === "passed") {
        setSuccess("Your liveness verification was successful.");
        setStage("complete");
      } else {
        setError(
          "Your verification has been submitted but is not yet complete. Please check your verification status later.",
        );
      }
    } catch (err) {
      const apiError = err as {
        response?: { data?: { message?: string; error?: string } };
      };

      const message =
        apiError.response?.data?.message ||
        apiError.response?.data?.error ||
        "Unable to complete liveness verification. Please try again later.";

      setError(message);
    } finally {
      setLoading(false);
    }
  };

  const continueToDashboard = () => {
    setError("");
    setSuccess("");
    onComplete();
  };

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10">
      <div className="mx-auto w-full max-w-lg">
        {/* Header */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-600 text-2xl font-bold text-white">
            P
          </div>

          <h1 className="text-2xl font-bold text-gray-900">PaySplit</h1>

          <p className="mt-2 text-sm text-gray-500">
            Complete your account verification
          </p>
        </div>

        {/* Progress */}
        <div className="mb-6 rounded-full bg-gray-200 p-1">
          <div className="h-2 w-full rounded-full bg-blue-600" />
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm sm:p-8">
          {stage === "liveness" && (
            <>
              <div className="mb-6">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-2xl">
                  <span aria-hidden="true">📷</span>
                </div>

                <h2 className="text-xl font-bold text-gray-900">
                  Liveness Verification
                </h2>

                <p className="mt-2 text-sm leading-6 text-gray-500">
                  Please upload a clear selfie to complete your identity
                  verification. Make sure your face is visible and the image is
                  well lit.
                </p>
              </div>

              <form onSubmit={submitLiveness}>
                <label
                  htmlFor="selfie"
                  className="mb-2 block text-sm font-semibold text-gray-700"
                >
                  Upload your selfie
                </label>

                <input
                  id="selfie"
                  type="file"
                  accept="image/*"
                  capture="user"
                  onChange={handleSelfieChange}
                  className="block w-full cursor-pointer rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm text-gray-600 file:mr-4 file:rounded-lg file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                />

                {selfie && (
                  <p className="mt-2 text-xs text-green-600">
                    Selected: {selfie.name}
                  </p>
                )}

                {error && (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {error}
                  </div>
                )}

                {success && (
                  <div
                    role="status"
                    className="mt-4 rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-700"
                  >
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading || !selfie}
                  className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Submitting verification..." : "Submit Selfie"}
                </button>
              </form>
            </>
          )}

          {stage === "complete" && (
            <div className="py-6 text-center">
              <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-green-100 text-3xl text-green-600">
                ✓
              </div>

              <h2 className="text-xl font-bold text-gray-900">
                Verification Submitted
              </h2>

              <p className="mt-3 text-sm leading-6 text-gray-500">
                Your liveness verification has passed. You can continue to your
                PaySplit dashboard.
              </p>

              <button
                type="button"
                onClick={continueToDashboard}
                className="mt-6 w-full rounded-xl bg-blue-600 px-5 py-3 font-semibold text-white hover:bg-blue-700"
              >
                Continue to Dashboard
              </button>
            </div>
          )}

          {/* Assessment Development Mode */}
          <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50 p-4">
            <p className="text-sm font-semibold text-blue-900">
              Assessment Development Mode
            </p>

            <p className="mt-1 text-xs leading-5 text-blue-700">
              Continue to the dashboard without completing selfie verification.
              Your backend KYC status will remain pending.
            </p>

            <button
              type="button"
              onClick={continueToDashboard}
              className="mt-3 w-full rounded-lg border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 transition hover:bg-blue-100"
            >
              Skip Verification — Continue to Dashboard
            </button>
          </div>
        </div>

        <p className="mt-6 text-center text-xs text-gray-400">
          Your information is handled securely by PaySplit.
        </p>
      </div>
    </div>
  );
}
