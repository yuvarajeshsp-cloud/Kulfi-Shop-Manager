// Downloads and printing that also work inside the Android app, where
// <a download> and window.print() do nothing. saveFile follows the hub's
// @rajesh-hub/native saveFile (HUB-DATA-05). The Capacitor code loads only there.
type Shell = { Capacitor?: { isNativePlatform?: () => boolean } };
export const inApp = () =>
  (globalThis as Shell).Capacitor?.isNativePlatform?.() === true;

const base64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

/** Resolves false when the person closes the share screen without saving. */
export async function saveFile(name: string, blob: Blob): Promise<boolean> {
  if (!inApp()) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return true;
  }
  const { Filesystem, Directory, Share } = await import("./native");
  const { uri } = await Filesystem.writeFile({
    path: name,
    data: await base64(blob),
    directory: Directory.Cache,
  });
  try {
    await Share.share({ title: name, files: [uri] });
    return true;
  } catch (e) {
    if (String(e).toLowerCase().includes("cancel")) return false;
    throw e;
  }
}

export async function printPage() {
  if (!inApp()) return window.print();
  const { Printer } = await import("./native");
  await Printer.print({ title: document.title });
}
