"use client";
import { useEffect, useRef } from "react";
import { useQuery } from "@tanstack/react-query";
import { getNewOrderCount } from "@/lib/api/orders";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { countChanged } from "@/store/order-badge";
let audio: AudioContext | undefined;
export function enableSound() {
  try {
    audio ??= new AudioContext();
    void audio.resume().catch(() => {});
  } catch {
    /* Audio is optional. */
  }
}
export function useOrderBadge(enabled: boolean) {
  const dispatch = useAppDispatch(),
    sound = useAppSelector((s) => s.orderBadge.sound);
  const last = useRef<number | undefined>(undefined);
  const { data } = useQuery({
    queryKey: ["orders", "new-count"],
    queryFn: getNewOrderCount,
    enabled,
    refetchInterval: 60000,
    refetchIntervalInBackground: true,
  });
  useEffect(() => {
    if (!enabled || data === undefined) return;
    if (sound && last.current !== undefined && data > last.current && audio?.state === "running") {
      const tone = audio.createOscillator(),
        gain = audio.createGain();
      gain.gain.value = 0.04;
      tone.connect(gain);
      gain.connect(audio.destination);
      tone.start();
      tone.stop(audio.currentTime + 0.18);
    }
    last.current = data;
    dispatch(countChanged(data));
  }, [enabled, data, sound, dispatch]);
  return useAppSelector((s) => s.orderBadge.count);
}
