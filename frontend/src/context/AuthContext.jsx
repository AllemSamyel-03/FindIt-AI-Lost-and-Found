import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('findit_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('findit_token')));

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('findit_token');
    if (!token) {
      setUser(null);
      setUnreadCount(0);
      setLoading(false);
      return null;
    }
    try {
      const res = await api.get('/auth/me');
      const fetchedUser = res.data?.data?.user || null;
      const unread = res.data?.data?.counts?.unreadNotifications ?? 0;
      setUser(fetchedUser);
      setUnreadCount(unread);
      if (fetchedUser) {
        localStorage.setItem('findit_user', JSON.stringify(fetchedUser));
      }
      return fetchedUser;
    } catch {
      localStorage.removeItem('findit_token');
      localStorage.removeItem('findit_user');
      setUser(null);
      setUnreadCount(0);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: loggedUser } = res.data.data;
    localStorage.setItem('findit_token', token);
    localStorage.setItem('findit_user', JSON.stringify(loggedUser));
    setUser(loggedUser);
    await refreshMe();
    return loggedUser;
  };

  const register = async (payload) => {
    const res = await api.post('/auth/register', payload);
    const { token, user: newUser } = res.data.data;
    localStorage.setItem('findit_token', token);
    localStorage.setItem('findit_user', JSON.stringify(newUser));
    setUser(newUser);
    await refreshMe();
    return newUser;
  };

  const logout = () => {
    localStorage.removeItem('findit_token');
    localStorage.removeItem('findit_user');
    setUser(null);
    setUnreadCount(0);
  };

  const updateProfile = async (payload) => {
    const res = await api.put('/auth/me', payload);
    const updatedUser = res.data.data.user;
    setUser(updatedUser);
    localStorage.setItem('findit_user', JSON.stringify(updatedUser));
    return updatedUser;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadCount,
        setUnreadCount,
        refreshMe,
        login,
        register,
        logout,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
