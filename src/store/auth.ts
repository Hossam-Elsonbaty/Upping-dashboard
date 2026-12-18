import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { Permission, StaffUser } from "@/lib/permissions";
import type { RootState } from "./index";

interface AuthState {
  user: StaffUser | null;
  status: "checking" | "ready" | "error" | "forbidden" | "expired" | "signedOut";
}

const initialState: AuthState = { user: null, status: "checking" };

const auth = createSlice({
  name: "auth",
  initialState,
  reducers: {
    sessionStarted: (): AuthState => initialState,
    sessionLoaded: (_state, { payload }: PayloadAction<StaffUser>): AuthState => ({ user: payload, status: "ready" }),
    sessionCheckFailed: (state) => { if (!state.user) state.status = "error"; },
    sessionDenied: (): AuthState => ({ user: null, status: "forbidden" }),
    sessionExpired: (state) => { state.status = state.user ? "expired" : "signedOut"; },
    sessionCleared: (): AuthState => ({ user: null, status: "signedOut" }),
  },
});

export const { sessionStarted, sessionLoaded, sessionCheckFailed, sessionDenied, sessionExpired, sessionCleared } = auth.actions;
export const selectUser = (state: RootState) => state.auth.user;
export const selectAuthStatus = (state: RootState) => state.auth.status;
const noPermissions: Permission[] = [];
export const selectPermissions = (state: RootState) => state.auth.user?.permissions ?? noPermissions;
export default auth.reducer;
