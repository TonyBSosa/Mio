// Referencias saneadas: nunca visita configuraciones privadas, bases,
// informes de espectadores, dependencias instaladas ni medios.
const fs = require("node:fs"),
  path = require("node:path"),
  crypto = require("node:crypto"),
  zlib = require("node:zlib");
const { local, root } = require("./config.cjs");
const sha = (b) => crypto.createHash("sha256").update(b).digest("hex");
const allowed = new Set([
  ".js",
  ".cjs",
  ".mjs",
  ".ts",
  ".html",
  ".css",
  ".json",
  ".md",
  ".ps1",
  ".sh",
]);
const excluded = new Set([
  "node_modules",
  ".local",
  ".angular",
  ".git",
  "dist",
  "graphify-out",
  "reports",
  "exports",
  "tmp",
  "public",
  "assets",
]);
const privatePattern = /@[a-zA-Z0-9._]+/g;
const docsAllowed = new Set([
  "README.md",
  "INCREMENTO-6.md",
  "PLAN-INTEGRACION-MIO.md",
  "INFORME-TECNICO.md",
  "IDENTIDAD-Y-RESERVAS.md",
]);
function collect(base, dir = base, rows = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (
      entry.isSymbolicLink() ||
      excluded.has(entry.name) ||
      entry.name.startsWith(".env") ||
      /\.(pem|key|pfx|db|log|zip|png|jpe?g)$/i.test(entry.name)
    )
      continue;
    const f = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collect(base, f, rows);
      continue;
    }
    if (
      !allowed.has(path.extname(f)) ||
      (path.extname(f) === ".md" && !docsAllowed.has(entry.name))
    )
      continue;
    const before = fs.statSync(f),
      raw = fs.readFileSync(f),
      after = fs.statSync(f);
    if (before.mtimeMs !== after.mtimeMs || before.size !== after.size)
      throw new Error(
        "Fuente cambió durante la referencia; repetir sin interferir con su autor",
      );
    let content = raw
      .toString("utf8")
      .replace(privatePattern, "REDACTED_REFERENCE");
    if (path.extname(f) === ".md")
      content = content
        .replace(/https:\/\/[^\s)]+ngrok-free\.[^\s)]+/g, "[TUNNEL_REDACTED]")
        .replace(/@[a-zA-Z0-9._]+/g, "@REFERENCE");
    rows.push({
      path: path.relative(base, f).replaceAll("\\", "/"),
      sourceSha256: sha(raw),
      content,
    });
  }
  return rows.sort((a, b) => a.path.localeCompare(b.path));
}
const manifest = {
  createdAt: new Date().toISOString(),
  baseCommit: "046e105",
  references: [],
};
for (const [name, source] of [
  ["tiktok-poc", "D:/VANGUARDIA/MIO/MIO-TikTok-POC"],
  ["buyer-experience", "D:/VANGUARDIA/MIO-Buyer-Experience"],
]) {
  const files = collect(source),
    sourceVersion = sha(
      JSON.stringify(files.map((f) => ({ path: f.path, sha: f.sourceSha256 }))),
    );
  const dest = path.join(
    local,
    "references",
    `${name}-${sourceVersion.slice(0, 12)}.json.gz`,
  );
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest))
    fs.writeFileSync(
      dest,
      zlib.gzipSync(JSON.stringify({ sourceVersion, sanitized: false, redistributionReviewed: false, files })),
      { flag: "wx" },
    );
  manifest.references.push({
    name,
    source,
    sourceVersion,
    files: files.length,
    bundleSha256: sha(fs.readFileSync(dest)),
    localBundle: path.relative(root, dest).replaceAll("\\", "/"),
    sanitized: false, redistributionReviewed: false,
    excluded:
      "private config, installed dependencies, DB/data, viewer reports, media, caches",
  });
}
fs.mkdirSync(path.join(local, "references"), { recursive: true });
fs.writeFileSync(
  path.join(local, "references/manifest.json"),
  JSON.stringify(manifest, null, 2) + "\n",
);
console.log(
  JSON.stringify(
    manifest.references.map(({ name, sourceVersion, files }) => ({
      name,
      version: sourceVersion.slice(0, 12),
      files,
    })),
  ),
);
