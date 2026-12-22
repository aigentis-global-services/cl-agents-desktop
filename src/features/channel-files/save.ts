import { downloadNativeMedia } from "../messages/native-download";
import { isNativeMediaSource } from "../messages/attachment-source";

/** Saves a file from a host media address: the desktop host writes it to
 * Downloads, the browser downloads it through the page. */
export async function saveSource(source: string, name: string) {
  if (isNativeMediaSource(source)) {
    await downloadNativeMedia(source, name);
    return;
  }
  const link = document.createElement("a");
  link.href = source;
  link.download = name;
  link.rel = "noopener";
  document.body.append(link);
  link.click();
  link.remove();
}
