import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { apiRequest } from "../api/client";
import { WILAYAH_KERJA_OPTIONS } from "../utils/indonesiaRegions";

export default function UserFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    nip: "",
    name: "",
    email: "",
    role: "logistik",
    instansi: "",
    wilayah_kerja: "Nasional (Pusat)",
    is_active: true,
    password: "",
  });
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isEdit) return;

    let active = true;
    async function loadUser() {
      try {
        const data = await apiRequest(`/users/${id}`);
        if (!active) return;
        setForm({
          nip: data.nip || "",
          name: data.name || "",
          email: data.email || "",
          role: data.role || "logistik",
          instansi: data.instansi || "",
          wilayah_kerja: data.wilayah_kerja || "Nasional (Pusat)",
          is_active: Boolean(data.is_active),
          password: "",
        });
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadUser();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  function handleChange(event) {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    const payload = {
      nip: form.nip || null,
      name: form.name,
      email: form.email,
      role: form.role,
      instansi: form.instansi || null,
      wilayah_kerja: form.wilayah_kerja || "Nasional (Pusat)",
      is_active: form.is_active,
    };
    if (form.password) {
      payload.password = form.password;
    }

    try {
      await apiRequest(isEdit ? `/users/${id}` : "/users", {
        method: isEdit ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      navigate("/petugas");
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="py-12 text-center text-sm text-slate-500">
        Memuat akun petugas...
      </div>
    );
  }

  return (
    <section className="max-w-lg mx-auto bg-white border border-slate-200 rounded-lg p-6">
      <div className="mb-5 pb-4 border-b border-slate-200">
        <Link
          to="/petugas"
          className="text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          &larr; Kembali ke Petugas
        </Link>
        <h1 className="mt-2 text-lg font-semibold text-slate-900">
          {isEdit ? "Edit Akun Petugas" : "Tambah Akun Petugas"}
        </h1>
      </div>

      {error && (
        <div className="p-3 mb-4 text-xs text-red-700 rounded-md bg-red-50 border border-red-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            NIP (opsional)
          </label>
          <input
            name="nip"
            value={form.nip}
            onChange={handleChange}
            placeholder="199411022019021007"
            className="w-full px-3 py-2 text-sm tabular-nums bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Nama lengkap
          </label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Email dinas
          </label>
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
            required
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Instansi / unit kerja
          </label>
          <input
            name="instansi"
            value={form.instansi}
            onChange={handleChange}
            placeholder="Perum BULOG / Dinas Perdagangan"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Wilayah penugasan
          </label>
          <input
            name="wilayah_kerja"
            list="wilayah-kerja-list"
            value={form.wilayah_kerja}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
          <datalist id="wilayah-kerja-list">
            {WILAYAH_KERJA_OPTIONS.map((w) => (
              <option key={w} value={w} />
            ))}
          </datalist>
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            Peran
          </label>
          <select
            name="role"
            value={form.role}
            onChange={handleChange}
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          >
            <option value="logistik">Logistik</option>
            <option value="disperindag">Disperindag</option>
            <option value="admin">Admin</option>
          </select>
        </div>
        <div>
          <label className="block mb-1 text-xs font-medium text-slate-700">
            {isEdit
              ? "Kata sandi baru (kosongkan jika tidak diubah)"
              : "Kata sandi (min. 8 karakter)"}
          </label>
          <input
            type="password"
            name="password"
            value={form.password}
            onChange={handleChange}
            minLength={isEdit ? undefined : 8}
            required={!isEdit}
            placeholder="••••••••"
            className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
          />
        </div>
        <label className="flex items-center gap-2 text-xs text-slate-700">
          <input
            type="checkbox"
            name="is_active"
            checked={form.is_active}
            onChange={handleChange}
          />
          Akun aktif
        </label>

        <div className="pt-2 flex justify-end gap-2">
          <Link
            to="/petugas"
            className="px-3.5 py-2 rounded-md border border-slate-300 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium disabled:opacity-50 cursor-pointer"
          >
            {submitting ? "Menyimpan..." : "Simpan"}
          </button>
        </div>
      </form>
    </section>
  );
}
