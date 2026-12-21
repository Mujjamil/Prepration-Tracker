export const documentLimit = 5 * 1024 * 1024;
export const acceptedDocuments =
  ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.rtf,.txt,.md,.csv";
export type RoomDocument = { id: number; name: string; size: number };

export function validDocument(name: string, size: number) {
  const dot = name.lastIndexOf(".");
  return (
    size > 0 &&
    size <= documentLimit &&
    name.length <= 180 &&
    !/[\/\\\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(name) &&
    dot > 0 &&
    (acceptedDocuments.split(",").includes(name.slice(dot).toLowerCase()) ||
      !!imageType(name) ||
      !!audioType(name))
  );
}

export const acceptedImages = ".jpg,.jpeg,.png,.webp,.gif";
export function imageType(name: string) {
  const ext = name.slice(name.lastIndexOf(".")).toLowerCase();
  return acceptedImages.split(",").includes(ext)
    ? "image/" + (ext === ".jpg" ? "jpeg" : ext.slice(1))
    : "";
}

export function matchesImage(name: string, header: string) {
  switch (imageType(name)) {
    case "image/png":
      return header.startsWith("\x89PNG\r\n\x1a\n");
    case "image/jpeg":
      return header.startsWith("\xff\xd8\xff");
    case "image/webp":
      return header.startsWith("RIFF") && header.slice(8, 12) === "WEBP";
    case "image/gif":
      return /^GIF8[79]a/.test(header);
    default:
      return true;
  }
}

const audioTypes = new Map([
  [".mp3", "audio/mpeg"],
  [".m4a", "audio/mp4"],
  [".wav", "audio/wav"],
  [".aac", "audio/aac"],
  [".ogg", "audio/ogg"],
  [".opus", "audio/ogg"],
  [".flac", "audio/flac"],
]);
export const acceptedAudio = [...audioTypes.keys()].join(",");
export function audioType(name: string) {
  return audioTypes.get(name.slice(name.lastIndexOf(".")).toLowerCase()) ?? "";
}

export function matchesAudio(name: string, header: string) {
  const type = audioType(name);
  if (!type) return true;
  if (header.length < 12) return false;
  switch (type) {
    case "audio/mpeg":
      return (
        header.startsWith("ID3") ||
        /^\xff[\xe2-\xe3\xf2-\xf3\xfa-\xfb]/.test(header)
      );
    case "audio/mp4":
      return header.slice(4, 8) === "ftyp";
    case "audio/wav":
      return header.startsWith("RIFF") && header.slice(8, 12) === "WAVE";
    case "audio/aac":
      return /^\xff[\xf0\xf1\xf8\xf9]/.test(header);
    case "audio/ogg":
      return header.startsWith("OggS");
    case "audio/flac":
      return header.startsWith("fLaC");
    default:
      return false;
  }
}
