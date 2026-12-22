import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <section className="max-w-md mx-auto my-12 p-6 bg-white border border-slate-200 rounded-lg text-center">
      <div className="text-sm font-semibold text-slate-500 mb-1">404</div>
      <h1 className="text-lg font-semibold text-slate-900">
        Halaman tidak ditemukan
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Alamat yang Anda buka tidak tersedia.
      </p>
      <Link
        to="/"
        className="mt-5 inline-flex items-center px-4 py-2 rounded-md bg-primary-700 hover:bg-primary-800 text-white text-sm font-medium transition-colors"
      >
        Kembali ke Overview
      </Link>
    </section>
  );
}
