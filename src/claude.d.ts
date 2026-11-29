/* the Claude artifact host's download capability, when the page runs there */
type Downloads = { save(file: { filename: string; data: string }): Promise<void> };
interface Window {
  claude?: { use?: (capability: "downloads") => Promise<Downloads | null | undefined> };
}
