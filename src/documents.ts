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
    acceptedDocuments.split(",").includes(name.slice(dot).toLowerCase())
  );
}
