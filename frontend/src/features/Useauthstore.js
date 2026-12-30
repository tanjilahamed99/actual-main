import { create } from "zustand";
import { useModuleTestStore } from "./Useteststore";
import { persist, createJSONStorage } from "zustand/middleware";

export const useAuthStore = create(
  persist(
    (set, get) => ({
      token: null,
      user: null,

      // id of the last student on this browser, so saved answers of one
      // person are never shown to another
      lastUserId: null,

      setAuth({ token, user }) {
        const previous = get().lastUserId;
        if (previous && previous !== user?._id) {
          useModuleTestStore.setState({ sessions: {} });
        }
        set({ token, user, lastUserId: user?._id ?? null });
      },

      clearAuth() {
        set({ token: null, user: null });
      },

      isAuthenticated() {
        return !!get().token;
      },
    }),
    {
      name: "Actual-IELTS-auth",
      storage: createJSONStorage(() => localStorage),
    },
  ),
);

// ─── Selectors ────────────────────────────────────────────────
export const selectToken = (s) => s.token;
export const selectUser = (s) => s.user;
export const selectIsAuthenticated = (s) => !!s.token;
