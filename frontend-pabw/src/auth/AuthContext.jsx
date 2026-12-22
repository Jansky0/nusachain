import { createContext, useContext, useEffect, useState } from "react";
import { apiRequest } from "../api/client";

const AuthContext = createContext(null);

function getSavedUser() {
  const savedUser = localStorage.getItem("user");
  if (!savedUser) return null;
  try {
    return JSON.parse(savedUser);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("access_token"));
  const [user, setUser] = useState(getSavedUser);

  function clearSession() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user");
    setToken(null);
    setUser(null);
  }

  useEffect(() => {
    if (!token) return;

    apiRequest("/auth/me")
      .then((me) => {
        localStorage.setItem("user", JSON.stringify(me));
        setUser(me);
      })
      .catch((err) => {
        if (err.status === 401) clearSession();
      });
  }, [token]);

  useEffect(() => {
    window.addEventListener("auth:expired", clearSession);
    return () => window.removeEventListener("auth:expired", clearSession);
  }, []);

  function login(accessToken, userData) {
    localStorage.setItem("access_token", accessToken);
    localStorage.setItem("user", JSON.stringify(userData));
    setToken(accessToken);
    setUser(userData);
  }

  async function logout() {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } catch {
      // Tetap bersihkan sesi lokal walau request logout gagal
    } finally {
      clearSession();
    }
  }

  const isAdmin = user?.role === "admin";
  const isLogistik = user?.role === "logistik";
  const isDisperindag = user?.role === "disperindag";
  const canManageLogistik = isAdmin || isLogistik;
  const canManageDisperindag = isAdmin || isDisperindag;

  return (
    <AuthContext.Provider
      value={{
        token,
        user,
        isAdmin,
        isLogistik,
        isDisperindag,
        canManageLogistik,
        canManageDisperindag,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  return useContext(AuthContext);
}
