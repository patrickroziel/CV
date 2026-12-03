type CallMessage = { method?: string; params?: { name?: string; arguments?: Record<string, unknown> } };

/** ChatGPT shows file parameters as strings and sometimes sends only file_…. Normalize before schema validation. */
export function normalizeEditorialCall<T extends CallMessage>(message: T): T {
  if (message.method !== "tools/call" || !message.params?.name) return message;
  if (message.params.name === "editorial_set_cover_video") {
    const args = message.params.arguments ?? (message.params.arguments = {});
    if (args.coverVideoUrl === null) args.coverVideoUrl = "";
    if (args.coverVideoName === null) args.coverVideoName = "";
    return message;
  }
  if (message.params.name === "editorial_link_preview") {
    const args = message.params.arguments ?? (message.params.arguments = {});
    for (const key of ["url", "id", "expectedVersion", "afterParagraph"] as const) {
      if (typeof args[key] !== "string") args[key] = "";
    }
    return message;
  }
  if (message.params.name !== "editorial_import_file") return message;
  const args = message.params.arguments;
  if (!args || typeof args !== "object") return message;
  const mime = typeof args.mime === "string" ? args.mime : undefined;
  const name = typeof args.name === "string" ? args.name : undefined;
  const extras = { ...(mime ? { mime_type: mime } : {}), ...(name ? { file_name: name } : {}) };
  const file = args.file;
  const finish = () => {
    for (const key of Object.keys(args)) {
      if (key !== "file") delete args[key];
    }
    return message;
  };
  if (typeof file === "string") {
    const value = file.trim();
    if (value.startsWith("{")) {
      try {
        const parsed = JSON.parse(value) as unknown;
        if (parsed && typeof parsed === "object") {
          args.file = { download_url: "", file_id: "", ...extras, ...(parsed as Record<string, unknown>) };
          return finish();
        }
      } catch { /* A bare file id follows. */ }
    }
    args.file = value.startsWith("https://")
      ? { download_url: value, file_id: `url:${value.slice(0, 180)}`, ...extras }
      : { download_url: "", file_id: value.slice(0, 256), ...extras };
    return finish();
  }
  if (file && typeof file === "object" && !Array.isArray(file)) {
    const record = file as Record<string, unknown>;
    if (typeof record.download_url !== "string" || record.download_url.length === 0) {
      if (typeof record.download_link === "string") record.download_url = record.download_link;
    }
    delete record.download_link;
    if (record.mime_type === null) delete record.mime_type;
    if (record.file_name === null) delete record.file_name;
    if (typeof record.download_url !== "string") record.download_url = "";
    if (typeof record.file_id !== "string") record.file_id = "";
    if (typeof record.mime_type !== "string" && mime) record.mime_type = mime;
    if (typeof record.file_name !== "string" && name) record.file_name = name;
  }
  return finish();
}
