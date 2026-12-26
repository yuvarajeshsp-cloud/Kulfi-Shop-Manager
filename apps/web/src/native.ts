import { registerPlugin } from "@capacitor/core";
export { Directory, Filesystem } from "@capacitor/filesystem";
export { Share } from "@capacitor/share";
// apps/mobile/android/.../PrinterPlugin.java
export const Printer = registerPlugin<{
  print(options: { title: string }): Promise<void>;
}>("Printer");
