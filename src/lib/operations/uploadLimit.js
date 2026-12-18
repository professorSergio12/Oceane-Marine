// Upload size limit for one save request (all files attached in that save, added together).
// Must match experimental.proxyClientMaxBodySize in next.config.mjs and nginx client_max_body_size.
// Files already stored on the record are not sent again, so they do not count.
export const MAX_SAVE_UPLOAD_MB = 100;
export const MAX_SAVE_UPLOAD_BYTES = MAX_SAVE_UPLOAD_MB * 1024 * 1024;

// Small allowance for the text fields and multipart overhead sent alongside the files
const NON_FILE_ALLOWANCE_BYTES = 512 * 1024;

const toMb = (bytes) => (bytes / 1024 / 1024).toFixed(1);

export function totalFileBytes(formData) {
  let total = 0;
  for (const [, value] of formData.entries()) {
    if (value && typeof value === "object" && typeof value.size === "number") total += value.size;
  }
  return total;
}

// Returns an error message if the files in this save are over the limit, otherwise ""
export function checkSaveUploadSize(formData) {
  const total = totalFileBytes(formData);
  if (total + NON_FILE_ALLOWANCE_BYTES <= MAX_SAVE_UPLOAD_BYTES) return "";
  return `The attached files add up to ${toMb(total)} MB. You can upload up to ${MAX_SAVE_UPLOAD_MB} MB per save. Please save some files now and attach the rest in a second save.`;
}

export function isUploadTooLarge(status, serverMessage = "") {
  return status === 413 || /parse body as FormData|body exceeded/i.test(serverMessage);
}

export const UPLOAD_TOO_LARGE_MESSAGE = `The files are too large to upload together (${MAX_SAVE_UPLOAD_MB} MB per save). Please upload fewer or smaller files at a time.`;
