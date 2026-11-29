/// <reference types="vite/client" />

declare module "virtual:fireballs" {
  type Row =
    | [date: string, lat: number, lon: number, radiatedE: number, impactKt: number]
    | [
        date: string,
        lat: number,
        lon: number,
        radiatedE: number,
        impactKt: number,
        alt: number | null,
        vx: number | null,
        vy: number | null,
        vz: number | null,
      ];
  const rows: Row[];
  export default rows;
}
