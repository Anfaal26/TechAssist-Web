import { createContext, useContext, useState } from 'react';
import { api, setToken, setStoredUser, getStoredUser, getToken } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(getStoredUser());

  async function login(email, password) {
    const data = await api.login({ email, password });
    setToken(data.token);
    setStoredUser(data.user);
    setUser(data.user);
  }

  async function register(name, email, password) {
    const data = await api.register({ name, email, password });
    setToken(data.token);
    setStoredUser(data.user);
    setUser(data.user);
  }

  function logout() {
    setToken(null);
    setStoredUser(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isAuthenticated: !!getToken(), login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
