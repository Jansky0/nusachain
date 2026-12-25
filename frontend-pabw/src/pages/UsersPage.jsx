import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { PlusIcon, SearchIcon } from "../components/Icons";
import { getInitials, roleLabel, statusDotColor } from "../utils/format";

const ROLE_TABS = [
  { value: "", label: "Semua" },
  { value: "admin", label: "Admin" },
  { value: "logistik", label: "Logistik" },
  { value: "disperindag", label: "Disperindag" },
];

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
  }, [search, reloadKey]);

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

  const visibleUsers = role ? users.filter((u) => u.role === role) : users;

  function tabCount(value) {
    if (!value) return users.length;
    return users.filter((u) => u.role === value).length;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h1 className="text-xl font-semibold text-slate-900 tracking-tight">
            Akun Petugas
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pengelolaan akun, NIP, instansi, wilayah kerja, dan peran petugas.
          </p>
        </div>
        <Link to="/petugas/new" className="nc-btn-primary px-3.5 py-2 text-sm">
          <PlusIcon className="w-4 h-4" />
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

      <section className="nc-card overflow-hidden">
        <div className="px-4 py-3 border-b border-[#e5e9ef] flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1">
            {ROLE_TABS.map((tab) => {
              const active = role === tab.value;
              return (
                <button
                  key={tab.value || "all"}
                  type="button"
                  onClick={() => setRole(tab.value)}
                  className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {tab.label}{" "}
                  <span
                    className={`ml-1 tabular-nums ${
                      active ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {tabCount(tab.value)}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <SearchIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari NIP, nama, email, instansi..."
              className="nc-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50/80 text-xs font-medium text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-4 py-2.5">Nama &amp; NIP</th>
                <th className="px-4 py-2.5">Email &amp; instansi</th>
                <th className="px-4 py-2.5">Wilayah kerja</th>
                <th className="px-4 py-2.5">Peran</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Memuat daftar petugas...
                  </td>
                </tr>
              ) : visibleUsers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-slate-500"
                  >
                    Tidak ada akun petugas yang cocok.
                  </td>
                </tr>
              ) : (
                visibleUsers.map((u) => {
                  const isSelf = Number(u.id) === Number(currentUser?.id);
                  const statusText = u.is_active ? "Aktif" : "Nonaktif";
                  return (
                    <tr
                      key={u.id}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <span className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center justify-center shrink-0">
                            {getInitials(u.name)}
                          </span>
                          <div>
                            <div className="font-medium text-slate-900">
                              {u.name}
                              {isSelf && (
                                <span className="ml-1.5 text-xs text-slate-500 font-normal">
                                  (Anda)
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-slate-500 tabular-nums">
                              {u.nip ? `NIP ${u.nip}` : "-"}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-slate-800">{u.email}</div>
                        <div className="text-xs text-slate-500">
                          {u.instansi || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs text-slate-700">
                        {u.wilayah_kerja || "Nasional (Pusat)"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          {roleLabel(u.role)}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs">
                        <span className="inline-flex items-center gap-1.5 text-slate-700">
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${statusDotColor(
                              statusText,
                            )}`}
                          />
                          {statusText}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            to={`/petugas/${u.id}/edit`}
                            className="nc-btn-subtle"
                          >
                            Edit
                          </Link>
                          {!isSelf && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleToggleActive(u)}
                                className="nc-btn-subtle"
                              >
                                {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(u)}
                                className="nc-btn-danger-subtle"
                              >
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
