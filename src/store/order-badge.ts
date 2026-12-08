import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { sessionCleared } from "./auth";
const initialState = { count: 0, sound: false };
const slice = createSlice({
  name: "orderBadge",
  initialState,
  reducers: {
    countChanged(state, action: PayloadAction<number>) {
      state.count = action.payload;
    },
    soundChanged(state, action: PayloadAction<boolean>) {
      state.sound = action.payload;
    },
  },
  extraReducers: (b) => {
    b.addCase(sessionCleared, () => initialState);
  },
});
export const { countChanged, soundChanged } = slice.actions;
export default slice.reducer;
