import React, { createContext, useContext, useEffect, useState } from 'react';
import axios from 'axios';

const AuthContext = createContext(null);
const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

function getSavedUser() {
  const savedUser = localStorage.getItem('mockmateUser');

  if (!savedUser) {
    return null;
  }

  try {
    return JSON.parse(savedUser);
  } catch (error) {
    localStorage.removeItem('mockmateUser');
    return null;
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    if (!localStorage.getItem('mockmateToken')) {
      return null;
    }

    return getSavedUser();
  });
  const [token, setToken] = useState(() => localStorage.getItem('mockmateToken'));

  useEffect(() => {
    const interceptorId = axios.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error.response && error.response.status;
        const requestUrl = error.config && error.config.url
          ? error.config.url
          : '';
        const isPasswordValidation =
          requestUrl.includes('/auth/profile/password');
        const isLoginOrRegister =
          requestUrl.includes('/auth/login') ||
          requestUrl.includes('/auth/register');

        if (
          status === 401 &&
          !isPasswordValidation &&
          !isLoginOrRegister
        ) {
          localStorage.removeItem('mockmateToken');
          localStorage.removeItem('mockmateUser');
          setToken(null);
          setUser(null);
        }

        return Promise.reject(error);
      }
    );

    return () => {
      axios.interceptors.response.eject(interceptorId);
    };
  }, []);

  useEffect(() => {
    if (!token) return undefined;

    let isMounted = true;

    async function verifySavedSession() {
      try {
        await axios.get(`${API_URL}/auth/profile`, {
          headers: { Authorization: `Bearer ${token}` }
        });
      } catch (error) {
        if (
          isMounted &&
          error.response &&
          error.response.status === 401
        ) {
          localStorage.removeItem('mockmateToken');
          localStorage.removeItem('mockmateUser');
          setToken(null);
          setUser(null);
          window.location.replace('/login');
        }
      }
    }

    verifySavedSession();
    return () => {
      isMounted = false;
    };
  }, [token]);

  function saveAuthData(data) {
    localStorage.setItem('mockmateToken', data.token);
    localStorage.setItem('mockmateUser', JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
  }

  async function login(email, password) {
    const response = await axios.post(`${API_URL}/auth/login`, { email, password });
    saveAuthData(response.data);
  }

  async function register(name, email, password) {
    const response = await axios.post(`${API_URL}/auth/register`, {
      name,
      email,
      password
    });
    saveAuthData(response.data);
  }

  function logout() {
    localStorage.removeItem('mockmateToken');
    localStorage.removeItem('mockmateUser');
    setToken(null);
    setUser(null);
  }

  function updateUser(updatedUser) {
    localStorage.setItem('mockmateUser', JSON.stringify(updatedUser));
    setUser(updatedUser);
  }

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
