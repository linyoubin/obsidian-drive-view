/**
 * 0.2.36：第三阶段测试器（真实文件路由 `#/docpdf/<fileFid>`）。
 *
 * 用户实测：`https://pan.quark.cn/list#/docpdf/1552063ef7084b8bae279374310b753c` 能打开 PDF。
 * 因此先测「文件路由 + 编码方式」，目录路由只做对照：
 *   ① `quark://webview?url=` + 整体编码(`#/docpdf/<fileFid>`)
 *   ② `quark://open?url=`   + 整体编码（同上）
 *   ③ 仅 `https://pan.quark.cn/list#/docpdf/<fileFid>`（不套 scheme，让系统选 UL/浏览器）
 *   ④ `quark://webview?url=` + 只把 `#` 编码
 *   ⑤ 目录对照：`quark://webview?url=` + 整体编码(`#/list/all/<folderFid>`)
 *
 * 四选一结果照旧；只有 ok 才写模板。不创建分享（无 `/s/`、无 share API）。
 */

import { encodeQuarkUrlTemplate } from "./QuarkUrl";

export type RouteCandidateGroup = "file" | "folder";

export interface RouteCandidate {
  caseId: number;
  id: string;
  group: RouteCandidateGroup;
  outer: string;
  outerLabel: string;
  innerTemplate: string;
  encoded: boolean;
  url: string;
  template: string;
  label: string;
}

const FILE_INNER = "https://pan.quark.cn/list#/docpdf/{fileFid}";
const FOLDER_INNER = "https://pan.quark.cn/list#/list/all/{fid}";

function fill(text: string, fileFid: string, folderFid: string): string {
  return text.replace(/\{fileFid\}/g, encodeURIComponent(fileFid)).replace(/\{fid\}/g, encodeURIComponent(folderFid));
}

export function buildRouteCandidates(input: { fileFid: string; folderFid: string }): RouteCandidate[] {
  const fileFid = String(input?.fileFid ?? "").trim();
  const folderFid = String(input?.folderFid ?? "").trim();
  if (!fileFid && !folderFid) return [];

  const rows: Array<Omit<RouteCandidate, "caseId" | "id">> = [];
  if (fileFid) {
    const fileInner = fill(FILE_INNER, fileFid, folderFid);
    const fileEncoded = encodeQuarkUrlTemplate(FILE_INNER); // 保留占位符
    const fileActualEncoded = encodeURIComponent(fileInner);

    rows.push({
      group: "file",
      outer: "quark-webview",
      outerLabel: "quark://webview?url=",
      innerTemplate: FILE_INNER,
      encoded: true,
      url: `quark://webview?url=${fileActualEncoded}`,
      template: `quark://webview?url=${fileEncoded}`,
      label: "① webview + 整体编码（文件 #/docpdf/，最可能）",
    });
    rows.push({
      group: "file",
      outer: "quark-open",
      outerLabel: "quark://open?url=",
      innerTemplate: FILE_INNER,
      encoded: true,
      url: `quark://open?url=${fileActualEncoded}`,
      template: `quark://open?url=${fileEncoded}`,
      label: "② open + 整体编码（文件 #/docpdf/，对照）",
    });
    rows.push({
      group: "file",
      outer: "https",
      outerLabel: "（不套 scheme）",
      innerTemplate: FILE_INNER,
      encoded: false,
      url: fileInner,
      template: "https://pan.quark.cn/list#/docpdf/{fileFid}",
      label: "③ 仅 https 文件路由（让系统选 Universal Link / 浏览器）",
    });
    rows.push({
      group: "file",
      outer: "quark-webview",
      outerLabel: "quark://webview?url=",
      innerTemplate: FILE_INNER,
      encoded: true,
      url: `quark://webview?url=${fileInner.replace(/#/g, "%23")}`,
      template: `quark://webview?url=${FILE_INNER.replace(/#/g, "%23")}`,
      label: "④ webview + 只把 # 编码（其余不编码）",
    });
  }

  if (folderFid) {
    const folderInner = fill(FOLDER_INNER, fileFid, folderFid);
    const folderEncoded = encodeQuarkUrlTemplate(FOLDER_INNER);
    rows.push({
      group: "folder",
      outer: "quark-webview",
      outerLabel: "quark://webview?url=",
      innerTemplate: FOLDER_INNER,
      encoded: true,
      url: `quark://webview?url=${encodeURIComponent(folderInner)}`,
      template: `quark://webview?url=${folderEncoded}`,
      label: "⑤ 目录对照：webview + 整体编码（#/list/all/<folderFid>）",
    });
  }

  return rows.map((row, index) => ({ ...row, caseId: index + 1, id: `case-${index + 1}` }));
}

/** 确认可用后写入的模板（文件含 `{fileFid}`、目录含 `{fid}`）。 */
export function candidateTemplate4(candidate: RouteCandidate): string {
  return candidate.template ?? "";
}

/** 只有「对了」才写模板。 */
export function shouldSaveTemplate4(result: "ok" | "wrong-place" | "blank" | "no-app"): boolean {
  return result === "ok";
}

export interface RouteTestLogInput {
  caseId: number;
  group: RouteCandidateGroup;
  outer: string;
  inner: string;
  encoded: boolean;
  result?: "ok" | "wrong-place" | "blank" | "no-app";
}

export interface RouteTestLogFields extends RouteTestLogInput {
  innerLen: number;
  route: "docpdf" | "list";
  fidKind: "file" | "folder";
}

export function formatRouteTestLog(input: RouteTestLogInput): RouteTestLogFields {
  const route = input.group === "file" ? "docpdf" : "list";
  return {
    ...input,
    innerLen: input.inner.length,
    route,
    fidKind: input.group,
  };
}
