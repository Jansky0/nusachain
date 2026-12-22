import { Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ProtectedRoute from "./routes/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import CommandCenterPage from "./pages/CommandCenterPage";
import ArmadaPage from "./pages/ArmadaPage";
import LogistikFormPage from "./pages/LogistikFormPage";
import StokGudangPage from "./pages/StokGudangPage";
import KomoditasPage from "./pages/KomoditasPage";
import KomoditasFormPage from "./pages/KomoditasFormPage";
import AduanPage from "./pages/AduanPage";
import AduanDetailPage from "./pages/AduanDetailPage";
import AduanFormPage from "./pages/AduanFormPage";
import UsersPage from "./pages/UsersPage";
import UserFormPage from "./pages/UserFormPage";
import NotFoundPage from "./pages/NotFoundPage";
import { useAuth } from "./auth/AuthContext";
import { AnchorIcon } from "./components/Icons";

const CURRENT_YEAR = new Date().getFullYear();

export default function App() {
  const { token } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-[#eef2f6] text-slate-900">
      <Navbar />
      <main
        className={
          token
            ? "flex-1 w-full max-w-screen-2xl mx-auto px-4 sm:px-6 py-6"
            : "flex-1 w-full"
        }
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/" element={<CommandCenterPage />} />
            <Route path="/armada" element={<ArmadaPage />} />
            <Route path="/gudang" element={<StokGudangPage />} />
            <Route path="/aduan" element={<AduanPage />} />
            <Route path="/aduan/:id" element={<AduanDetailPage />} />
            <Route path="/komoditas" element={<KomoditasPage />} />
          </Route>

          <Route
            element={<ProtectedRoute allowedRoles={["admin", "logistik"]} />}
          >
            <Route path="/armada/new" element={<LogistikFormPage />} />
            <Route path="/armada/:id/edit" element={<LogistikFormPage />} />
          </Route>

          <Route
            element={<ProtectedRoute allowedRoles={["admin", "disperindag"]} />}
          >
            <Route path="/aduan/new" element={<AduanFormPage />} />
            <Route path="/aduan/:id/edit" element={<AduanFormPage />} />
            <Route path="/komoditas/new" element={<KomoditasFormPage />} />
            <Route path="/komoditas/:id/edit" element={<KomoditasFormPage />} />
          </Route>

          <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
            <Route path="/petugas" element={<UsersPage />} />
            <Route path="/petugas/new" element={<UserFormPage />} />
            <Route path="/petugas/:id/edit" element={<UserFormPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </main>

      {token && (
        <footer className="border-t border-slate-200 bg-white py-3.5 px-4 sm:px-6 no-print">
          <div className="max-w-screen-2xl mx-auto flex flex-wrap justify-between items-center gap-2 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-600">
              <AnchorIcon className="w-3.5 h-3.5 text-primary-700" />
              &copy; {CURRENT_YEAR} NusaChain
            </span>
            <span>Sistem Pemantauan Logistik Maritim &amp; Harga Pangan 3T Indonesia</span>
          </div>
        </footer>
      )}
    </div>
  );
}
