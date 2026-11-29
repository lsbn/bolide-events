/// <reference types="vite/client" />

declare module "virtual:fireballs" {
  const rows: import("./lib/data.ts").Row[];
  export default rows;
}
