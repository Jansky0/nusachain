import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import {
  EditIcon,
  GlobeIcon,
  PlusIcon,
  SearchIcon,
  ShieldAlertIcon,
  TrashIcon,
} from "../components/Icons";
import {
  getInitials,
  roleBadgeStyle,
  roleLabel,
  statusDotColor,
} from "../utils/format";

export default function UsersPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    async function fetchUsers() {
      try {
        const params = new URLSearchParams();
        if (search.trim()) params.set("search", search.trim());
        if (role) params.set("role", role);
        const query = params.toString() ? `?${params.toString()}` : "";
        const data = await apiRequest(`/users${query}`);
        if (!active) return;
        setUsers(Array.isArray(data) ? data : []);
        setError("");
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }

    fetchUsers();

    return () => {
      active = false;
    };
  }, [search, role, reloadKey]);

  async function handleToggleActive(target) {
    setError("");
    setMessage("");
    try {
      await apiRequest(`/users/${target.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !target.is_active }),
      });
      setMessage(
        `Status akun ${target.name} diubah menjadi ${
          !target.is_active ? "Aktif" : "Nonaktif"
        }.`,
      );
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleDelete(target) {
    const confirmed = window.confirm(
      `Hapus akun petugas "${target.name}" (${target.email})?`,
    );
    if (!confirmed) return;

    setError("");
    setMessage("");
    try {
      const res = await apiRequest(`/users/${target.id}`, { method: "DELETE" });
      setMessage(res?.message || "Akun petugas berhasil dihapus.");
      setReloadKey((k) => k + 1);
    } catch (err) {
      setError(err.message);
    }
  }

  const countAktif = users.filter((u) => u.is_active).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-end gap-3">
        <div>
          <p className="text-[11px] font-semibold tracking-wider uppercase text-primary-700">
            Administrasi Sistem &amp; RBAC
          </p>
          <h1 className="text-xl font-semibold text-slate-900 mt-0.5 tracking-tight">
            Petugas
          </h1>
          <p className="text-sm text-slate-600 mt-0.5">
            Pengelolaan akun, NIP, instansi, wilayah kerja, dan peran petugas.
          </p>
        </div>
        <Link to="/petugas/new" className="nc-btn-primary px-3.5 py-2 text-sm">
          <PlusIcon className="w-4 h-4" />
          Tambah petugas
        </Link>
      </div>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl">
          {message}
        </div>
      )}

      {error && (
        <div className="p-3 flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-xl">
          <ShieldAlertIcon className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="nc-toolbar p-3 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[230px]">
          <SearchIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari NIP, nama, email, instansi, atau wilayah..."
            className="nc-input w-full pl-9 pr-3 py-2"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="nc-select px-3 py-2"
        >
          <option value="">Semua peran</option>
          <option value="admin">Admin</option>
          <option value="logistik">Logistik</option>
          <option value="disperindag">Disperindag</option>
        </select>

        <div className="hidden sm:flex items-center gap-1.5 pl-2 border-l border-slate-200 text-xs tabular-nums">
          <span className="px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/80 font-medium">
            {countAktif} aktif
          </span>
          <span className="px-2 py-1 rounded-full bg-slate-100 text-slate-700 font-medium">
            {users.length - countAktif} nonaktif
          </span>
        </div>
      </div>

      <section className="nc-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Nama &amp; NIP</th>
                <th className="px-4 py-3">Email &amp; instansi</th>
                <th className="px-4 py-3">Wilayah kerja</th>
                <th className="px-4 py-3">Peran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Memuat daftar petugas...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    Tidak ada akun petugas yang cocok.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = Number(u.id) === Number(currentUser?.id);
                  const statusText = u.is_active ? "Aktif" : "Nonaktif";
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-9 h-9 rounded-full border text-xs font-semibold inline-flex items-center justify-center shrink-0 ${
                              u.role === "admin"
                                ? "bg-slate-100 border-slate-300 text-slate-800"
                                : u.role === "disperindag"
                                  ? "bg-sky-50 border-sky-200 text-sky-700"
                                  : "bg-emerald-50 border-emerald-200 text-emerald-700"
                            }`}
                          >
                            {getInitials(u.name)}
                          </span>
                          <div>
                            <div className="font-semibold text-slate-900">
                              {u.name}
                              {isSelf && (
                                <span className="ml-2 text-[11px] px-1.5 py-0.5 rounded bg-primary-50 text-primary-700 border border-primary-200/70 font-medium">
                                  Anda
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {u.nip ? `NIP ${u.nip}` : "-"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="text-slate-800 font-medium">{u.email}</div>
                        <div className="text-xs text-slate-500">
                          {u.instansi || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">
                          <GlobeIcon className="w-3 h-3 text-slate-400" />
                          {u.wilayah_kerja || "Nasional (Pusat)"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium px-2.5 py-0.5 rounded-full border ${roleBadgeStyle(
                            u.role,
                          )}`}
                        >
                          {roleLabel(u.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              statusText,
                            )}`}
                          />
                          {statusText}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/petugas/${u.id}/edit`}
                            className="nc-btn-subtle"
                          >
                            <EditIcon className="w-3 h-3" />
                            Edit
                          </Link>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u)}
                                className="nc-btn-subtle text-amber-700 hover:bg-amber-50 hover:border-amber-200 hover:text-amber-800"
                              >
                                {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(u)}
                                className="nc-btn-danger-subtle"
                              >
                                <TrashIcon className="w-3 h-3" />
                                Hapus
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
