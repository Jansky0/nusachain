import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { BrandMark } from "../components/BrandMark";

const DEMO_OFFICERS = [
  { label: "Logistik", email: "logistik@nusachain.id", password: "password" },
  {
    label: "Disperindag",
    email: "disperindag@nusachain.id",
    password: "password",
  },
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
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#f6f8fa]">
      <div className="hidden lg:flex lg:col-span-5 bg-[#0c233c] text-white p-10 flex-col justify-between">
        <div className="flex items-center gap-3">
          <BrandMark className="w-8 h-8" surface="dark" roundedClass="rounded-lg" />
          <span className="text-base font-semibold tracking-tight">
            NusaChain
          </span>
        </div>

        <div className="max-w-sm space-y-6">
          <h1 className="text-2xl font-semibold leading-snug text-white">
            Sistem Pemantauan Distribusi Tol Laut &amp; Stabilisasi Harga Pangan 3T
          </h1>
          <div className="divide-y divide-white/10 border-t border-b border-white/10 text-sm text-slate-300">
            <div className="py-3">
              Cakupan operasional Kawasan Barat, Tengah, dan Timur Indonesia.
            </div>
            <div className="py-3">
              Pemetaan rute kapal, koordinat posisi, dan peringatan gelombang BMKG.
            </div>
            <div className="py-3">
              Evaluasi disparitas harga pasar terhadap acuan HET Bapanas Zona 1-3.
            </div>
          </div>
        </div>

        <div className="text-xs text-slate-400">
          Akses khusus petugas internal terdaftar (Admin, Logistik, Disperindag).
        </div>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-sm nc-card p-6 sm:p-7">
          <div className="lg:hidden flex items-center gap-2.5 mb-5 pb-4 border-b border-slate-100">
            <BrandMark className="w-7 h-7" surface="light" />
            <span className="text-sm font-semibold text-slate-900">
              NusaChain Command Center
            </span>
          </div>

          <h2 className="text-lg font-semibold text-slate-900">
            Masuk Petugas
          </h2>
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
                NIP atau Email Dinas
              </label>
              <input
                type="text"
                id="login"
                name="login"
                value={form.login}
                onChange={handleChange}
                placeholder="nama@nusachain.id atau NIP"
                className="nc-input w-full px-3 py-2"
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
                placeholder="Masukkan kata sandi"
                className="nc-input w-full px-3 py-2"
                required
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="nc-btn-primary w-full py-2.5 text-sm"
            >
              {submitting ? "Memeriksa..." : "Masuk"}
            </button>
          </form>

          {import.meta.env.DEV && (
            <div className="mt-6 pt-4 border-t border-slate-100">
              <div className="text-xs text-slate-500 mb-2">
                Isi cepat akun demo development
              </div>
              <div className="grid grid-cols-3 gap-2">
                {DEMO_OFFICERS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    onClick={() =>
                      setForm({ login: acc.email, password: acc.password })
                    }
                    className="nc-btn-secondary py-1.5 px-2 text-xs"
                  >
                    {acc.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
