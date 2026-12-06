import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { sessionCleared } from "./auth";
import type { RootState } from "./index";

interface PickerState { owner: string | null; ids: string[] }
const initialState: PickerState = { owner: null, ids: [] };
const picker = createSlice({
  name: "mediaPicker",
  initialState,
  reducers: {
    pickerOpened: (_state, { payload }: PayloadAction<string>): PickerState => ({ owner: payload, ids: [] }),
    pickerClosed: (state, { payload }: PayloadAction<string>) => {
      if (state.owner === payload) return initialState;
    },
    pickerAssetToggled: (state, { payload }: PayloadAction<{ id: string; multiple: boolean }>) => {
      if (!state.owner) return;
      const { id, multiple } = payload;
      state.ids = state.ids.includes(id) ? state.ids.filter((item) => item !== id) : multiple ? [...state.ids, id] : [id];
    },
  },
  extraReducers: (builder) => { builder.addCase(sessionCleared, () => initialState); },
});

export const { pickerOpened, pickerClosed, pickerAssetToggled } = picker.actions;
export const selectPickerOwner = (state: RootState) => state.mediaPicker.owner;
export const selectPickedIds = (state: RootState) => state.mediaPicker.ids;
export default picker.reducer;
