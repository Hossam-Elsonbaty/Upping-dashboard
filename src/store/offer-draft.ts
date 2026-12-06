import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { OfferInput, OfferTarget } from "@/lib/api/marketing-types";
import { sessionCleared } from "./auth";
import type { RootState } from "./index";

export type OfferStep = 0 | 1 | 2 | 3;
const blank: OfferInput = {
  name: { en: "", ar: "" }, type: "percent", value: 0,
  startsAt: "", endsAt: "", targets: [],
};
const initialState: { key: string | null; step: OfferStep; input: OfferInput; edited: boolean } = {
  key: null, step: 0, input: blank, edited: false,
};
const draft = createSlice({
  name: "offerDraft",
  initialState,
  reducers: {
    draftOpened: (state, { payload }: PayloadAction<{ key: string; existing?: OfferInput }>) => {
      if (state.key !== payload.key) return { ...initialState, key: payload.key, input: payload.existing ?? blank };
    },
    draftChanged: (state, { payload }: PayloadAction<Partial<Omit<OfferInput, "targets">>>) => {
      Object.assign(state.input, payload);
      state.edited = true;
    },
    draftTargetToggled: (state, { payload }: PayloadAction<OfferTarget>) => {
      const match = state.input.targets.findIndex((target) => target.kind === payload.kind && target.id === payload.id);
      if (match < 0) state.input.targets.push(payload);
      else state.input.targets.splice(match, 1);
      state.edited = true;
    },
    draftStepChanged: (state, { payload }: PayloadAction<OfferStep>) => { state.step = payload; },
    draftClosed: (state, { payload }: PayloadAction<string>) => {
      if (state.key === payload) return initialState;
    },
  },
  extraReducers: (builder) => { builder.addCase(sessionCleared, () => initialState); },
});

export const { draftOpened, draftChanged, draftTargetToggled, draftStepChanged, draftClosed } = draft.actions;
export const selectOfferDraft = (state: RootState) => state.offerDraft;
export default draft.reducer;
