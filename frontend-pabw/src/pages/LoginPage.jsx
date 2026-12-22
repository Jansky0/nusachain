import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  AnchorIcon,
  LockIcon,
  ShieldAlertIcon,
  ShipIcon,
  TagIcon,
  UserCheckIcon,
  UsersIcon,
} from "../components/Icons";

const DEMO_OFFICERS = [
  {
    label: "Logistik",
    caption: "Armada & Gudang",
    email: "logistik@nusachain.id",
    password: "password",
    icon: "ship",
  },
  {
    label: "Disperindag",
    caption: "EWS & HET",
    email: "disperindag@nusachain.id",
    password: "password",
    icon: "tag",
  },
  {
    label: "Admin",
    caption: "Koordinator",
    email: "admin@nusachain.id",
    password: "password",
    icon: "users",
  },
];

function DemoIcon({ type }) {
  if (type === "ship") return <ShipIcon className="w-4 h-4 text-primary-700" />;
  if (type === "tag") return <TagIcon className="w-4 h-4 text-sky-700" />;
  return <UsersIcon className="w-4 h-4 text-slate-700" />;
}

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
    <div className="min-h-screen flex items-center justify-center bg-[#eef2f6] px-4 py-12">
      <div className="w-full max-w-md nc-card overflow-hidden">
        <div className="bg-[#0c4a6e] text-white px-6 py-6 border-b border-sky-950/60">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-lg bg-white/15 border border-white/25 inline-flex items-center justify-center shrink-0">
              <AnchorIcon className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-white">
                NusaChain Command Center
              </h1>
              <p className="text-xs text-sky-200 mt-0.5">
                Sistem Pemantauan Tol Laut &amp; Stabilisasi Pangan 3T Nasional
              </p>
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Masuk Petugas
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Gunakan NIP atau email dinas terdaftar untuk mengakses sistem.
            </p>
          </div>

          {error && (
            <div className="p-3 mb-4 flex items-start gap-2 text-xs text-red-700 rounded-lg bg-red-50 border border-red-200">
              <ShieldAlertIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login"
                className="block mb-1.5 text-xs font-medium text-slate-700"
              >
                NIP atau Email Dinas
              </label>
              <div className="relative">
                <UserCheckIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  id="login"
                  name="login"
                  value={form.login}
                  onChange={handleChange}
                  placeholder="nama@nusachain.id atau NIP"
                  className="nc-input w-full pl-9 pr-3 py-2.5"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block mb-1.5 text-xs font-medium text-slate-700"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <LockIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="password"
                  id="password"
                  name="password"
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Masukkan kata sandi"
                  className="nc-input w-full pl-9 pr-3 py-2.5"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="nc-btn-primary w-full py-2.5 px-4 text-sm"
            >
              {submitting ? "Memeriksa kredensial..." : "Masuk ke Command Center"}
            </button>
          </form>
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200">
          <div className="flex items-center justify-between mb-2.5">
            <span className="text-xs font-medium text-slate-600">
              Akses cepat akun demo
            </span>
            <span className="text-[11px] text-slate-500">
              Sandi: <strong className="font-semibold text-slate-700">password</strong>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DEMO_OFFICERS.map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() =>
                  setForm({ login: acc.email, password: acc.password })
                }
                className="p-2.5 rounded-lg border border-slate-200 bg-white hover:border-primary-300 hover:bg-primary-50/50 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-1.5 mb-1">
                  <DemoIcon type={acc.icon} />
                  <span className="text-xs font-semibold text-slate-900">
                    {acc.label}
                  </span>
                </div>
                <div className="text-[11px] text-slate-500 leading-tight">
                  {acc.caption}
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
