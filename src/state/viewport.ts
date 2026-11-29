/* screen measurements the legends need from the views */
import { create } from "zustand";

/* screen px per map viewBox unit */
export const useViewport = create<{ mapPx: number }>()(() => ({ mapPx: 1 }));
