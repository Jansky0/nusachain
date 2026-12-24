import { lazy, Suspense } from "react";
import { Outlet, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import ProtectedRoute from "./routes/ProtectedRoute";

const LoginPage = lazy(() => import("./pages/LoginPage"));
const CommandCenterPage = lazy(() => import("./pages/CommandCenterPage"));
const ArmadaPage = lazy(() => import("./pages/ArmadaPage"));
const LogistikFormPage = lazy(() => import("./pages/LogistikFormPage"));
const StokGudangPage = lazy(() => import("./pages/StokGudangPage"));
const KomoditasPage = lazy(() => import("./pages/KomoditasPage"));
const KomoditasFormPage = lazy(() => import("./pages/KomoditasFormPage"));
const BeritaPage = lazy(() => import("./pages/BeritaPage"));
const AduanPage = lazy(() => import("./pages/AduanPage"));
const AduanDetailPage = lazy(() => import("./pages/AduanDetailPage"));
const AduanFormPage = lazy(() => import("./pages/AduanFormPage"));
const UsersPage = lazy(() => import("./pages/UsersPage"));
const UserFormPage = lazy(() => import("./pages/UserFormPage"));
const AuditLogsPage = lazy(() => import("./pages/AuditLogsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function PageLoader() {
  return (
    <div className="py-16 text-center text-sm text-slate-500">
      Memuat halaman...
    </div>
  );
}

function ShellLayout() {
  return (
    <AppShell>
      <Suspense fallback={<PageLoader />}>
        <Outlet />
      </Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <Suspense fallback={<PageLoader />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route element={<ProtectedRoute />}>
          <Route element={<ShellLayout />}>
            <Route path="/" element={<CommandCenterPage />} />
            <Route path="/armada" element={<ArmadaPage />} />
            <Route path="/gudang" element={<StokGudangPage />} />
            <Route path="/aduan" element={<AduanPage />} />
            <Route path="/aduan/:id" element={<AduanDetailPage />} />
            <Route path="/komoditas" element={<KomoditasPage />} />
            <Route path="/berita" element={<BeritaPage />} />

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
              <Route path="/audit-logs" element={<AuditLogsPage />} />
            </Route>
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
