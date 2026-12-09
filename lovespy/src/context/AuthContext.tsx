"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export interface User {
  id?: string;
  name: string;
  phone: string;
  email: string;
  points: number;
  role?: string;
}

type Result = { success: boolean; error?: string; message?: string };

interface AuthContextType {
  /** The logged-in customer, or null for guests. */
  user: User | null;
  /** True once we know whether someone is logged in. */
  authReady: boolean;
  /** True when an admin session is active in this browser. */
  isAdmin: boolean;
  otpSent: boolean;
  isLoginModalOpen: boolean;
  openLoginModal: () => void;
  closeLoginModal: () => void;
  sendOTP: (payload: { phone?: string; email?: string }) => Promise<Result & { devHint?: string }>;
  verifyOTP: (payload: { phone?: string; email?: string; otp: string; name?: string }) => Promise<Result>;
  /** Log in with just name + mobile number (when Admin → Customer Login is "Simple"). */
  quickLogin: (payload: { name: string; phone: string }) => Promise<Result>;
  updateProfile: (payload: { name?: string; email?: string }) => Promise<Result>;
  adminLogin: (payload: { username: string; password: string }) => Promise<Result>;
  adminLogout: () => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
  /** fetch() that sends the login cookie. Kept for existing callers. */
  fetchWithAuth: (url: string, options?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const postJson = async (url: string, body: unknown, method = "POST") => {
  const res = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.success !== false, data };
};

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store" });
      const data = await res.json();
      setUser(data.user || null);
      setIsAdmin(!!data.isAdmin);
    } catch {
      setUser(null);
    } finally {
      setAuthReady(true);
    }
  }, []);

  useEffect(() => {
    // Old versions stored fake tokens in localStorage — remove them.
    ["lovespy_token", "lovespy_user"].forEach((k) => localStorage.removeItem(k));
    refreshSession();
  }, [refreshSession]);

  const openLoginModal = () => setIsLoginModalOpen(true);

  const closeLoginModal = () => {
    setIsLoginModalOpen(false);
    setOtpSent(false);
  };

  const sendOTP: AuthContextType["sendOTP"] = async (payload) => {
    try {
      const { ok, data } = await postJson("/api/auth/otp/send", payload);
      if (ok) {
        setOtpSent(true);
        return { success: true, message: data.message, devHint: data.devHint };
      }
      return { success: false, error: data.error || "Failed to send the code." };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  };

  const verifyOTP: AuthContextType["verifyOTP"] = async (payload) => {
    try {
      const { ok, data } = await postJson("/api/auth/otp/verify", payload);
      if (ok && data.user) {
        setUser(data.user);
        closeLoginModal();
        return { success: true };
      }
      return { success: false, error: data.error || "Verification failed." };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  };

  const quickLogin: AuthContextType["quickLogin"] = async (payload) => {
    try {
      const { ok, data } = await postJson("/api/auth/quick-login", payload);
      if (ok && data.user) {
        setUser(data.user);
        closeLoginModal();
        return { success: true };
      }
      return { success: false, error: data.error || "Login failed." };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  };

  const updateProfile: AuthContextType["updateProfile"] = async (payload) => {
    try {
      const { ok, data } = await postJson("/api/auth/me", payload, "PATCH");
      if (ok && data.user) {
        setUser(data.user);
        return { success: true };
      }
      return { success: false, error: data.error || "Could not save your profile." };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  };

  const adminLogin: AuthContextType["adminLogin"] = async (payload) => {
    try {
      const { ok, data } = await postJson("/api/auth/admin-login", payload);
      if (ok) {
        setIsAdmin(true);
        return { success: true };
      }
      return { success: false, error: data.error || "Admin login failed." };
    } catch {
      return { success: false, error: "Network error. Please check your connection." };
    }
  };

  const adminLogout = async () => {
    await postJson("/api/auth/admin-login", undefined, "DELETE").catch(() => {});
    setIsAdmin(false);
  };

  const logout = async () => {
    await postJson("/api/auth/me", undefined, "DELETE").catch(() => {});
    setUser(null);
  };

  const fetchWithAuth = (url: string, options: RequestInit = {}) =>
    fetch(url, { ...options, credentials: "same-origin" });

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        otpSent,
        isLoginModalOpen,
        openLoginModal,
        closeLoginModal,
        sendOTP,
        verifyOTP,
        quickLogin,
        updateProfile,
        adminLogin,
        adminLogout,
        logout,
        refreshSession,
        fetchWithAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};
