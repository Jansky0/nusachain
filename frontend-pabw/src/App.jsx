import { Outlet, Route, Routes } from "react-router-dom";
import AppShell from "./components/AppShell";
import ProtectedRoute from "./routes/ProtectedRoute";
import LoginPage from "./pages/LoginPage";
import CommandCenterPage from "./pages/CommandCenterPage";
import ArmadaPage from "./pages/ArmadaPage";
import LogistikFormPage from "./pages/LogistikFormPage";
import StokGudangPage from "./pages/StokGudangPage";
import KomoditasPage from "./pages/KomoditasPage";
import KomoditasFormPage from "./pages/KomoditasFormPage";
import BeritaPage from "./pages/BeritaPage";
import AduanPage from "./pages/AduanPage";
import AduanDetailPage from "./pages/AduanDetailPage";
import AduanFormPage from "./pages/AduanFormPage";
import UsersPage from "./pages/UsersPage";
import UserFormPage from "./pages/UserFormPage";
import NotFoundPage from "./pages/NotFoundPage";

function ShellLayout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  );
}

export default function App() {
  return (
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
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
