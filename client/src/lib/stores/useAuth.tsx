import { create } from "zustand";
import { toast } from "sonner";
import { resetLocalProgress } from "../localSave";
import { useSaveState } from "./useSaveState";

export interface User {
  id: number;
  username: string;
  googleId: string | null;
  replitUserId: string | null;
}

interface AuthState {
  user: User | null;
  loading: boolean;
  isAuthenticated: boolean;
  fetchUser: () => Promise<void>;
  loginWithUsername: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  loginWithReplit: () => Promise<void>;
  loginWithGoogle: () => void;
  logout: () => Promise<void>;
}

export const useAuth = create<AuthState>((set) => ({
  user: null,
  loading: true,
  isAuthenticated: false,

  fetchUser: async () => {
    try {
      set({ loading: true });
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch("/api/auth/user", { credentials: "include", signal: controller.signal });
      // Keep abort timer active through body read — cold-start servers can send
      // headers immediately but stall the body while initializing.
      if (response.ok) {
        const user = await response.json();
        clearTimeout(timeout);
        set({ user, isAuthenticated: true, loading: false });
      } else {
        clearTimeout(timeout);
        set({ user: null, isAuthenticated: false, loading: false });
      }
    } catch (error) {
      // AbortError (timeout) or network failure - either way, unblock the game
      set({ user: null, isAuthenticated: false, loading: false });
    }
  },

  loginWithUsername: async (username: string, password: string) => {
    try {
      const response = await fetch("/auth/username", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      if (response.ok) {
        const data = await response.json();
        set({ user: data.user, isAuthenticated: true });
        return { success: true };
      } else {
        const error = await response.json();
        return { success: false, error: error.message };
      }
    } catch (error) {
      console.error("Error logging in with username:", error);
      return { success: false, error: "Failed to connect to server" };
    }
  },

  loginWithReplit: async () => {
    try {
      const replitAuthButton = document.querySelector('#replit-auth-container button');
      if (replitAuthButton) {
        (replitAuthButton as HTMLButtonElement).click();
      } else {
        console.error("Replit Auth button not found");
      }
    } catch (error) {
      console.error("Error triggering Replit Auth:", error);
    }
  },

  loginWithGoogle: () => {
    window.location.href = "/auth/google";
  },

  logout: async () => {
    try {
      const saved = await useSaveState.getState().saveGame();
      if (!saved && !window.confirm(
        "Your latest progress couldn't be saved to your account. Sign out anyway and lose it?"
      )) return;
      const response = await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      if (!response.ok) throw new Error(`Logout failed (${response.status})`);
      // Clear the user first: that stops autosave before progress is reset.
      set({ user: null, isAuthenticated: false });
      useSaveState.setState({ synced: false });
      resetLocalProgress();
      window.location.reload();
    } catch (error) {
      console.error("Error logging out:", error);
      toast.error("Couldn't sign out. Please try again.");
    }
  },
}));
