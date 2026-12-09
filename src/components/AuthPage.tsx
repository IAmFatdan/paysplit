import { useState } from "react";
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  ArrowLeft,
  Eye,
  EyeOff,
} from "lucide-react";
import { signup, verifyEmail, setPassword, login } from "../services/auth";

type Stage = "login" | "signup" | "verify" | "password";

interface Props {
  onAuthenticated: () => void;
}

export default function AuthPage({ onAuthenticated }: Props) {
  const [stage, setStage] = useState<Stage>("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPasswordValue] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  function getError(err: unknown) {
    const e = err as {
      response?: { data?: { message?: string; error?: string } };
      message?: string;
    };

    return (
      e.response?.data?.message ||
      e.response?.data?.error ||
      e.message ||
      "Something went wrong. Please try again."
    );
  }

  function saveToken(data: unknown) {
    const result = data as {
      accessToken?: string;
      token?: string;
      data?: { accessToken?: string; token?: string };
    };

    const token =
      result?.accessToken ||
      result?.token ||
      result?.data?.accessToken ||
      result?.data?.token;

    if (!token) {
      throw new Error("The API response did not contain an access token.");
    }

    sessionStorage.setItem("paysplit_token", token);
    sessionStorage.removeItem("paysplit_setup_token");
    onAuthenticated();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    setLoading(true);

    try {
      if (stage === "signup") {
        await signup({ firstName, lastName, email });
        setStage("verify");
        setMessage("Verification code sent. Check your email.");
      } else if (stage === "verify") {
        const result = (await verifyEmail(email, code)) as {
          setupToken?: string;
          data?: { setupToken?: string };
        };

        const token = result.setupToken || result.data?.setupToken;

        if (!token) {
          throw new Error(
            "Verification succeeded, but no setup token was returned.",
          );
        }

        sessionStorage.setItem("paysplit_setup_token", token);
        setStage("password");
        setMessage("Email verified. Create your password.");
      } else if (stage === "password") {
        if (password !== confirmPassword) {
          throw new Error("Your passwords do not match.");
        }

        const setupToken = sessionStorage.getItem("paysplit_setup_token");

        if (!setupToken) {
          throw new Error(
            "Your setup session has expired. Please sign up again.",
          );
        }

        const result = await setPassword(setupToken, password, confirmPassword);

        saveToken(result);
      } else {
        const result = await login(email, password);
        saveToken(result);
      }
    } catch (err) {
      setError(getError(err));
    } finally {
      setLoading(false);
    }
  }

  const titles: Record<Stage, string> = {
    login: "Welcome back",
    signup: "Create your account",
    verify: "Verify your email",
    password: "Secure your account",
  };

  const descriptions: Record<Stage, string> = {
    login: "Sign in to manage your money with confidence.",
    signup: "Start building a smarter way to manage your salary.",
    verify: "Enter the six-digit code sent to your email.",
    password: "Create a password to complete your registration.",
  };

  return (
    <div className="min-h-screen bg-[#f5f7fb] flex items-center justify-center p-5">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-blue-600 text-white text-2xl font-bold">
            P
          </div>
          <h1 className="text-2xl font-bold mt-3 text-slate-900">PaySplit</h1>
          <p className="text-sm text-slate-500">Your salary. Your rules.</p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-7">
          <h2 className="text-2xl font-bold text-slate-900">{titles[stage]}</h2>
          <p className="text-sm text-slate-500 mt-2 mb-6">
            {descriptions[stage]}
          </p>

          {error && (
            <div
              role="alert"
              className="bg-red-50 text-red-700 p-3 rounded-lg text-sm mb-4"
            >
              {error}
            </div>
          )}

          {message && (
            <div
              role="status"
              className="bg-blue-50 text-blue-700 p-3 rounded-lg text-sm mb-4"
            >
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {stage === "signup" && (
              <>
                <div>
                  <label className="text-sm font-medium">First name</label>
                  <div className="relative mt-1">
                    <User
                      className="absolute left-3 top-3.5 text-slate-400"
                      size={18}
                    />
                    <input
                      required
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className="w-full border rounded-lg py-3 pl-10 pr-3 outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="First name"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium">Last name</label>
                  <input
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full border rounded-lg py-3 px-3 mt-1 outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Last name"
                  />
                </div>
              </>
            )}

            {(stage === "login" || stage === "signup") && (
              <div>
                <label className="text-sm font-medium">Email address</label>
                <div className="relative mt-1">
                  <Mail
                    className="absolute left-3 top-3.5 text-slate-400"
                    size={18}
                  />
                  <input
                    required
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border rounded-lg py-3 pl-10 pr-3 outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="you@example.com"
                  />
                </div>
              </div>
            )}

            {stage === "verify" && (
              <div>
                <label className="text-sm font-medium">Verification code</label>
                <input
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  maxLength={6}
                  inputMode="numeric"
                  className="w-full border rounded-lg py-3 px-3 mt-1 tracking-[0.4em] text-center text-xl outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="000000"
                />
              </div>
            )}

            {(stage === "login" || stage === "password") && (
              <div>
                <label className="text-sm font-medium">Password</label>
                <div className="relative mt-1">
                  <Lock
                    className="absolute left-3 top-3.5 text-slate-400"
                    size={18}
                  />
                  <input
                    required
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPasswordValue(e.target.value)}
                    minLength={8}
                    className="w-full border rounded-lg py-3 pl-10 pr-10 outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter password"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-3 text-slate-400 hover:text-blue-600"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>
            )}

            {stage === "password" && (
              <div className="relative mt-1">
                <input
                  required
                  type={showConfirmPassword ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  minLength={8}
                  className="w-full border rounded-lg py-3 px-3 pr-10 outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="Confirm password"
                />

                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-3 text-slate-400 hover:text-blue-600"
                  aria-label={
                    showConfirmPassword ? "Hide password" : "Show password"
                  }
                >
                  {showConfirmPassword ? (
                    <EyeOff size={18} />
                  ) : (
                    <Eye size={18} />
                  )}
                </button>
              </div>
            )}

            <button
              disabled={loading}
              type="submit"
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg py-3 flex items-center justify-center gap-2"
            >
              {loading
                ? "Please wait..."
                : stage === "login"
                  ? "Sign in"
                  : stage === "signup"
                    ? "Create account"
                    : stage === "verify"
                      ? "Verify email"
                      : "Set password"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          <div className="mt-6 text-center text-sm">
            {stage === "login" && (
              <p>
                New to PaySplit?{" "}
                <button
                  onClick={() => {
                    setError("");
                    setMessage("");
                    setStage("signup");
                  }}
                  className="text-blue-600 font-semibold"
                >
                  Create an account
                </button>
              </p>
            )}

            {stage === "signup" && (
              <p>
                Already registered?{" "}
                <button
                  onClick={() => {
                    setError("");
                    setMessage("");
                    setStage("login");
                  }}
                  className="text-blue-600 font-semibold"
                >
                  Sign in
                </button>
              </p>
            )}

            {stage !== "login" && (
              <button
                onClick={() => {
                  setError("");
                  setMessage("");
                  setStage(
                    stage === "password"
                      ? "signup"
                      : stage === "verify"
                        ? "signup"
                        : "login",
                  );
                }}
                className="text-slate-500 hover:text-blue-600 flex items-center justify-center gap-2 mx-auto mt-3"
              >
                <ArrowLeft size={15} /> Go back
              </button>
            )}
          </div>
        </div>

        <p className="text-center text-xs text-slate-400 mt-6">
          Secure salary management, built around your priorities.
        </p>
      </div>
    </div>
  );
}
