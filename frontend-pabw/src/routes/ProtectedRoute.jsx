import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext";

const ROLE_NAMES = {
  admin: "Admin",
  logistik: "Logistik",
  disperindag: "Disperindag",
};

export default function ProtectedRoute({ allowedRoles = null }) {
  const { token, user } = useAuth();
  const location = useLocation();

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    const requiredText = allowedRoles.map((r) => ROLE_NAMES[r] || r).join(" atau ");
    return (
      <section className="max-w-md mx-auto my-12 p-6 bg-white border border-slate-200 rounded-lg text-center">
        <div className="text-sm font-semibold text-red-700 mb-1">
          Akses dibatasi (403)
        </div>
        <h1 className="text-lg font-semibold text-slate-900">
          Tidak ada hak akses
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          Halaman ini hanya untuk petugas <strong>{requiredText}</strong>.
          Anda masuk sebagai <strong>{user.name}</strong> ({ROLE_NAMES[user.role] || user.role}).
        </p>
        <div className="mt-5">
          <Link
            to="/"
            className="inline-flex items-center px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
          >
            Kembali ke Overview
          </Link>
        </div>
      </section>
    );
  }

  return <Outlet />;
}
