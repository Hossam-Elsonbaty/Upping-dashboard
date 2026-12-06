import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { sessionCleared } from "./auth";
import type { RootState } from "./index";

const initialState = { nextId: 0, items: [] as { id: number; message: string }[] };
const toasts = createSlice({
  name: "toasts",
  initialState,
  reducers: {
    toastAdded: (state, { payload }: PayloadAction<string>) => {
      state.items.push({ id: ++state.nextId, message: payload });
    },
    toastDismissed: (state, { payload }: PayloadAction<number>) => {
      state.items = state.items.filter((item) => item.id !== payload);
    },
  },
  extraReducers: (builder) => { builder.addCase(sessionCleared, () => initialState); },
});

export const { toastAdded, toastDismissed } = toasts.actions;
export const selectCurrentToast = (state: RootState) => state.toasts.items[0];
export default toasts.reducer;
