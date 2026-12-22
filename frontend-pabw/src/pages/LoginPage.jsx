import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";

const DEMO_OFFICERS = [
  { label: "Logistik", email: "logistik@nusachain.id", password: "password" },
  { label: "Disperindag", email: "disperindag@nusachain.id", password: "password" },
  { label: "Admin", email: "admin@nusachain.id", password: "password" },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { token, login } = useAuth();

  const [form, setForm] = useState({ login: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (token) {
    return <Navigate to="/" replace />;
  }

  function handleChange(event) {
    setForm((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const data = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({
          login: form.login,
          password: form.password,
        }),
      });
      login(data.access_token, data.user);
      navigate(location.state?.from || "/", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-sm bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-center gap-2 mb-5">
          <span className="w-7 h-7 rounded-md bg-primary-700 text-white inline-flex items-center justify-center">
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 21a9 9 0 009-9H3a9 9 0 009 9zM12 3v9m0 0l-4-4m4 4l4-4"
              />
            </svg>
          </span>
          <span className="text-sm font-semibold text-slate-900">NusaChain</span>
        </div>

        <h1 className="text-lg font-semibold text-slate-900">Masuk Petugas</h1>
        <p className="text-sm text-slate-500 mt-1 mb-5">
          Gunakan NIP atau email dinas terdaftar.
        </p>

        {error && (
          <div className="p-3 mb-4 text-xs text-red-700 rounded-md bg-red-50 border border-red-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="login"
              className="block mb-1.5 text-xs font-medium text-slate-700"
            >
              NIP atau Email
            </label>
            <input
              type="text"
              id="login"
              name="login"
              value={form.login}
              onChange={handleChange}
              placeholder="nama@nusachain.id"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              required
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block mb-1.5 text-xs font-medium text-slate-700"
            >
              Kata Sandi
            </label>
            <input
              type="password"
              id="password"
              name="password"
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md focus:outline-hidden focus:ring-2 focus:ring-primary-600/20 focus:border-primary-600"
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 px-4 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Memeriksa..." : "Masuk"}
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-slate-200">
          <p className="text-xs text-slate-500 mb-2">
            Isi cepat akun demo (kata sandi: password)
          </p>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_OFFICERS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() =>
                  setForm({ login: acc.email, password: acc.password })
                }
                className="py-1.5 px-2 rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
