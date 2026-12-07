/**
 * 0.2.36：夸克 URL 路由分派（用户实测 `#/docpdf/<fileFid>` 可打开 PDF）。
 *
 * 已证实：
 *   - 文件级：`https://pan.quark.cn/list#/docpdf/<fileFid>`
 *   - 目录级：`https://pan.quark.cn/list#/list/all/<folderFid>`
 * 二者是不同路由；文件 fid 当目录 fid 用必然打开错误页面（0.2.33-0.2.35 失败原因）。
 *
 * 未证实类型（image/video/xlsx/pptx）：先按 `docpdf` 试（注释标注未证实），
 * 若 App 对图片/表格有专用路由，后续实测再补。
 */

export type QuarkUrlKind = "file" | "folder";

/** 构造夸克网页路由：文件 → `/list#/docpdf/<fid>`；目录 → `/list#/list/all/<fid>`。 */
export function buildQuarkUrl(input: { kind: QuarkUrlKind; fid: string }): string {
  const fid = String(input?.fid ?? "").trim();
  return input.kind === "file"
    ? `https://pan.quark.cn/list#/docpdf/${fid}`
    : `https://pan.quark.cn/list#/list/all/${fid}`;
}

/** 编码内层 URL，但保留 `{fid}` / `{fileFid}` 占位符（模板里必须可见）。 */
export function encodeQuarkUrlTemplate(urlTemplate: string): string {
  return encodeURIComponent(urlTemplate)
    .replace(/%7Bfid%7D/gi, "{fid}")
    .replace(/%7BfileFid%7D/gi, "{fileFid}");
}

/**
 * 默认深链模板（外层 `quark://webview?url=`，内层整体编码；用户可改 scheme）。
 * 文件：`quark://webview?url=https%3A%2F%2Fpan.quark.cn%2Flist%23%2Fdocpdf%2F{fileFid}`
 * 目录：`quark://webview?url=https%3A%2F%2Fpan.quark.cn%2Flist%23%2Flist%2Fall%2F{fid}`
 */
export const DEFAULT_FILE_TEMPLATE = `quark://webview?url=${encodeQuarkUrlTemplate(
  "https://pan.quark.cn/list#/docpdf/{fileFid}"
)}`;
export const DEFAULT_FOLDER_TEMPLATE = `quark://webview?url=${encodeQuarkUrlTemplate(
  "https://pan.quark.cn/list#/list/all/{fid}"
)}`;

/** 按目标类型取默认模板（用户自定义模板非空时由调用方优先使用用户模板）。 */
export function defaultTemplateFor(kind: QuarkUrlKind): string {
  return kind === "file" ? DEFAULT_FILE_TEMPLATE : DEFAULT_FOLDER_TEMPLATE;
}
