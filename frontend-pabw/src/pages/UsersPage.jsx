import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { roleBadgeStyle, roleLabel } from "../utils/format";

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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">Petugas</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pengelolaan akun, NIP, instansi, dan peran petugas.
          </p>
        </div>
        <Link
          to="/petugas/new"
          className="px-3.5 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
        >
          Tambah petugas
        </Link>
      </div>

      {message && (
        <div className="p-3 text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md">
          {message}
        </div>
      )}

      {error && (
        <div className="p-3 text-sm text-red-700 bg-red-50 border border-red-200 rounded-md">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari NIP, nama, email, atau instansi..."
          className="flex-1 min-w-[240px] px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-md"
        >
          <option value="">Semua peran</option>
          <option value="admin">Admin</option>
          <option value="logistik">Logistik</option>
          <option value="disperindag">Disperindag</option>
        </select>
      </div>

      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500 border-b border-slate-200">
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
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Memuat daftar petugas...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Tidak ada akun petugas yang cocok.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = Number(u.id) === Number(currentUser?.id);
                  return (
                    <tr key={u.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-900">
                          {u.name}
                          {isSelf && (
                            <span className="ml-2 text-xs text-slate-500 font-normal">
                              (Anda)
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {u.nip ? `NIP ${u.nip}` : "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-700">{u.email}</div>
                        <div className="text-xs text-slate-500">
                          {u.instansi || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                        {u.wilayah_kerja || "Nasional (Pusat)"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${roleBadgeStyle(
                            u.role,
                          )}`}
                        >
                          {roleLabel(u.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium px-2 py-0.5 rounded-md border ${
                            u.is_active
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-red-50 text-red-700 border-red-200"
                          }`}
                        >
                          {u.is_active ? "Aktif" : "Nonaktif"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-2 text-xs font-medium">
                        <Link
                          to={`/petugas/${u.id}/edit`}
                          className="text-primary-700 hover:underline"
                        >
                          Edit
                        </Link>
                        {!isSelf && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleToggleActive(u)}
                              className="text-amber-700 hover:underline cursor-pointer"
                            >
                              {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(u)}
                              className="text-red-600 hover:underline cursor-pointer"
                            >
                              Hapus
                            </button>
                          </>
                        )}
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
