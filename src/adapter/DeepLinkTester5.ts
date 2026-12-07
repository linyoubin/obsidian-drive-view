/**
 * 0.2.37：fid 对照测试（样本模式）。
 *
 * 用户真样本（硬编码）：
 *   fid  = 1552063ef7084b8bae279374310b753c
 *   path = 00-inbox/SandStone IDATA V3.8.14 安装和升级指南.pdf
 * 同时用索引里同一路径的 fid 生成一组对照；两组 URL 除 fid 段外完全一致。
 *
 * 目的：0.2.36 全部「进 App 但空白」→ 判断是 fid 无效（索引字段/路径问题），
 * 还是 URL 本身需要额外参数（App 登录态 / referer / entry 等）。
 *
 * 不创建分享（无 `/s/`、无 share API）。
 */

import { encodeQuarkUrlTemplate } from "./QuarkUrl";

/** 用户提供的真实样本（有效链接）。 */
export const SAMPLE_FILE = {
  fid: "1552063ef7084b8bae279374310b753c",
  path: "00-inbox/SandStone IDATA V3.8.14 安装和升级指南.pdf",
} as const;

export type SampleGroup = "sample" | "index";

export interface SampleCandidate {
  caseId: number;
  id: string;
  group: SampleGroup;
  outer: string;
  label: string;
  /** 含 `{fileFid}` 的内层模板。 */
  innerTemplate: string;
  encoded: boolean;
  url: string;
  template: string;
}

const DOCPDF_TEMPLATE = "https://pan.quark.cn/list#/docpdf/{fileFid}";

function actualUrl(template: string, fid: string): string {
  return template.replace(/\{fileFid\}/g, encodeURIComponent(fid));
}

function sampleRows(fid: string, group: SampleGroup, prefix: string): SampleCandidate[] {
  const rawUrl = actualUrl(DOCPDF_TEMPLATE, fid);
  const encodedTemplate = encodeQuarkUrlTemplate(DOCPDF_TEMPLATE);
  const encodedUrl = encodeURIComponent(rawUrl);
  const tag = group === "sample" ? "S" : "I";
  return [
    {
      caseId: 0,
      id: `${prefix}1`,
      group,
      outer: "https",
      label: `${tag}1 裸 https 文件路由（系统选 Universal Link/浏览器）`,
      innerTemplate: DOCPDF_TEMPLATE,
      encoded: false,
      url: rawUrl,
      template: DOCPDF_TEMPLATE,
    },
    {
      caseId: 0,
      id: `${prefix}2`,
      group,
      outer: "quark-webview",
      label: `${tag}2 quark://webview?url= + 整体编码`,
      innerTemplate: DOCPDF_TEMPLATE,
      encoded: true,
      url: `quark://webview?url=${encodedUrl}`,
      template: `quark://webview?url=${encodedTemplate}`,
    },
    {
      caseId: 0,
      id: `${prefix}3`,
      group,
      outer: "quark-open",
      label: `${tag}3 quark://open?url= + 整体编码（对照）`,
      innerTemplate: DOCPDF_TEMPLATE,
      encoded: true,
      url: `quark://open?url=${encodedUrl}`,
      template: `quark://open?url=${encodedTemplate}`,
    },
  ];
}

/** 生成 S1-S3（真样本）+ I1-I3（索引 fid；没有索引项时省略）。 */
export function buildSampleCandidates(input: { sampleFid: string; indexFid: string }): SampleCandidate[] {
  const sampleFid = String(input?.sampleFid ?? "").trim() || SAMPLE_FILE.fid;
  const indexFid = String(input?.indexFid ?? "").trim();
  const rows: SampleCandidate[] = [...sampleRows(sampleFid, "sample", "S")];
  if (indexFid) rows.push(...sampleRows(indexFid, "index", "I"));
  return rows.map((row, index) => ({ ...row, caseId: index + 1 }));
}

/** 确认可用后写入的模板（含 `{fileFid}`）。 */
export function candidateTemplate5(candidate: SampleCandidate): string {
  return candidate.template;
}

/** 只有「对了」才写模板。 */
export function shouldSaveTemplate5(result: "ok" | "wrong-place" | "blank" | "no-app"): boolean {
  return result === "ok";
}

function normalizePath(path: string): string {
  return String(path ?? "").trim().replace(/^\/+/, "");
}

/**
 * 从索引条目里按路径取 fid（容错：完全相等 / 带前导斜杠 / 仅文件名匹配）。
 * 找不到返回 `""`。
 */
export function indexFidForPath(
  entries: ReadonlyArray<{ path: string; fid: string }>,
  path: string
): string {
  const target = normalizePath(path);
  if (!target) return "";
  const exact = entries.find((entry) => normalizePath(entry.path) === target);
  if (exact) return String(exact.fid ?? "");
  const suffix = entries.find((entry) => normalizePath(entry.path).endsWith(`/${target}`));
  if (suffix) return String(suffix.fid ?? "");
  const base = target.split("/").pop() ?? target;
  const byName = entries.find((entry) => normalizePath(entry.path).split("/").pop() === base);
  return byName ? String(byName.fid ?? "") : "";
}

export interface FidCompareLogInput {
  sample: string;
  index: string;
  indexPath: string;
  found: boolean;
}

export interface FidCompareLogFields {
  sample: string;
  index: string;
  equal: boolean;
  indexPath: string;
  indexFidNotFound: boolean;
}

/** 日志 `stage=deeplink-test state=fid-compare …` 的字段。 */
export function formatFidCompareLog(input: FidCompareLogInput): FidCompareLogFields {
  const sample = String(input.sample ?? "").trim();
  const index = String(input.index ?? "").trim();
  return {
    sample,
    index: index || "-",
    equal: sample !== "" && sample === index,
    indexPath: String(input.indexPath ?? "").trim(),
    indexFidNotFound: !input.found || index === "",
  };
}
