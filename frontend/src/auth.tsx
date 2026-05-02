import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "./api";

export type AccountRole = "ADMIN" | "MEMBER";

export type User = {
  id: string;
  name: string;
  email: string;
  accountRole: AccountRole;
};

type AuthState = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    accountRole: AccountRole,
  ) => Promise<void>;
  updateProfile: (name: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  logout: () => void;
};

const AuthContext = createContext<AuthState | null>(null);

const STORAGE_KEY = "ttm_token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const u = await api.me(token);
        if (!cancelled) setUser(u);
      } catch {
        if (!cancelled) {
          setUser(null);
          setToken(null);
          localStorage.removeItem(STORAGE_KEY);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  const login = useCallback(async (email: string, password: string) => {
    const { user: u, token: t } = await api.login(email, password);
    setUser(u);
    setToken(t);
    localStorage.setItem(STORAGE_KEY, t);
  }, []);

  const register = useCallback(
    async (name: string, email: string, password: string, accountRole: AccountRole) => {
      const { user: u, token: t } = await api.register(name, email, password, accountRole);
      setUser(u);
      setToken(t);
      localStorage.setItem(STORAGE_KEY, t);
    },
    [],
  );

  const updateProfile = useCallback(async (name: string) => {
    if (!token) return;
    const { user: u } = await api.updateProfile(token, name);
    setUser(u);
  }, [token]);

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!token) return;
      await api.changePassword(token, currentPassword, newPassword);
    },
    [token],
  );

  const logout = useCallback(() => {
    setUser(null);
    setToken(null);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      updateProfile,
      changePassword,
      logout,
    }),
    [user, token, loading, login, register, updateProfile, changePassword, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export function getStoredToken(): string | null {
  return localStorage.getItem(STORAGE_KEY);
}
