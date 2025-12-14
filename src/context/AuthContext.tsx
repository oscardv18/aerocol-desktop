import React, { createContext, useContext, useState, useEffect } from "react";
import { User, userService } from "@/services/UserService";

interface AuthContextType {
  user: User | null;
  login: (email: string, password_hash: string) => Promise<boolean>;
  logout: () => void;
  updateUser: (data: Partial<User>) => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // Check local storage for persisted session
    const storedUser = localStorage.getItem("aerocol_user");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password_hash: string) => {
    try {
      const validUser = await userService.verifyCredentials(email, password_hash);
      if (validUser) {
        setUser(validUser);
        localStorage.setItem("aerocol_user", JSON.stringify(validUser));
        return true;
      }
      return false;
    } catch (error) {
      console.error("Login error:", error);
      return false;
    }
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem("aerocol_user");
  };

  const updateUser = async (data: Partial<User>) => {
    if (!user) return;
    try {
      await userService.update(user.id, data);
      const updatedUser = { ...user, ...data };
      setUser(updatedUser);
      localStorage.setItem("aerocol_user", JSON.stringify(updatedUser));
    } catch (error) {
      console.error("Failed to update user:", error);
      throw error;
    }
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, updateUser, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
