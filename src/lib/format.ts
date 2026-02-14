export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${sizes[i]}`;
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${y}-${m}-${d} ${h}:${min}`;
}

export function getFileIconName(extension: string): string {
  const map: Record<string, string> = {
    pdf: "FileText",
    doc: "FileText",
    docx: "FileText",
    txt: "FileText",
    md: "FileText",
    xls: "Sheet",
    xlsx: "Sheet",
    csv: "Sheet",
    ppt: "Presentation",
    pptx: "Presentation",
    jpg: "Image",
    jpeg: "Image",
    png: "Image",
    gif: "Image",
    svg: "Image",
    webp: "Image",
    bmp: "Image",
    mp4: "Film",
    avi: "Film",
    mkv: "Film",
    mov: "Film",
    wmv: "Film",
    mp3: "Music",
    wav: "Music",
    flac: "Music",
    aac: "Music",
    ogg: "Music",
    zip: "Archive",
    rar: "Archive",
    "7z": "Archive",
    tar: "Archive",
    gz: "Archive",
    bz2: "Archive",
    xz: "Archive",
    iso: "Disc",
    img: "Disc",
    bin: "Binary",
    exe: "Binary",
    dll: "Binary",
    so: "Binary",
    js: "FileCode",
    ts: "FileCode",
    jsx: "FileCode",
    tsx: "FileCode",
    py: "FileCode",
    java: "FileCode",
    c: "FileCode",
    cpp: "FileCode",
    h: "FileCode",
    rs: "FileCode",
    go: "FileCode",
    sh: "FileCode",
    json: "FileJson",
    xml: "FileCode",
    html: "FileCode",
    css: "FileCode",
  };
  return map[extension.toLowerCase()] || "File";
}
