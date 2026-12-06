import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { sessionCleared } from "./auth";
import type { RootState } from "./index";

const initialState: Record<string, string[]> = {};
const selection = createSlice({
  name: "tableSelection",
  initialState,
  reducers: {
    rowsToggled: (state, { payload }: PayloadAction<{ table: string; ids: string[] }>) => {
      const { table, ids } = payload;
      const current = state[table] ?? [];
      state[table] = ids.every((id) => current.includes(id))
        ? current.filter((id) => !ids.includes(id))
        : [...new Set([...current, ...ids])];
    },
    tableSelectionCleared: (state, { payload }: PayloadAction<string>) => { delete state[payload]; },
  },
  extraReducers: (builder) => { builder.addCase(sessionCleared, () => initialState); },
});

export const { rowsToggled, tableSelectionCleared } = selection.actions;
const empty: string[] = [];
export const selectRows = (state: RootState, table: string) => state.tableSelection[table] ?? empty;
export default selection.reducer;
