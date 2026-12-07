/**
 * 0.2.36：真实路由分派（用户实测链接 `#/docpdf/<fileFid>`）。
 *
 * 结论（写进代码注释）：
 *   - 文件级路由 = `https://pan.quark.cn/list#/docpdf/<fileFid>`（用户实测可打开 PDF）
 *   - 目录级路由 = `https://pan.quark.cn/list#/list/all/<folderFid>`（已验证可进目录）
 *   - 二者不同路由：文件必须用 fileFid + docpdf，目录必须用 folderFid + list/all。
 */

import { describe, expect, test } from "bun:test";

import {
  DEFAULT_FOLDER_TEMPLATE,
  DEFAULT_FILE_TEMPLATE,
  buildQuarkUrl,
  defaultTemplateFor,
} from "../src/adapter/QuarkUrl";
import { createQuarkOpenTarget } from "../src/adapter/QuarkDeepLink";
import { buildRouteCandidates, candidateTemplate4 } from "../src/adapter/DeepLinkTester4";

const FILE_FID = "1552063ef7084b8bae279374310b753c";
const FOLDER_FID = "4e5cda2d01544632b54129bf61c22abb";

describe("0.2.36 路由构造器", () => {
  test("文件 → #/docpdf/<fileFid>；目录 → #/list/all/<folderFid>", () => {
    expect(buildQuarkUrl({ kind: "file", fid: FILE_FID })).toBe(
      `https://pan.quark.cn/list#/docpdf/${FILE_FID}`
    );
    expect(buildQuarkUrl({ kind: "folder", fid: FOLDER_FID })).toBe(
      `https://pan.quark.cn/list#/list/all/${FOLDER_FID}`
    );
    // 未证实类型（image/video/xlsx…）先按 docpdf 试（注释标注未证实）
    expect(buildQuarkUrl({ kind: "file", fid: "abc" })).toContain("#/docpdf/abc");
  });

  test("默认模板：整体编码、不含裸 #，文件用 {fileFid}、目录用 {fid}", () => {
    expect(DEFAULT_FILE_TEMPLATE.startsWith("quark://webview?url=")).toBe(true);
    expect(DEFAULT_FILE_TEMPLATE).toContain("%23");
    expect(DEFAULT_FILE_TEMPLATE).not.toContain("#");
    expect(DEFAULT_FILE_TEMPLATE).toContain("{fileFid}");

    expect(DEFAULT_FOLDER_TEMPLATE).toContain("%23");
    expect(DEFAULT_FOLDER_TEMPLATE).not.toContain("#");
    expect(DEFAULT_FOLDER_TEMPLATE).toContain("{fid}");

    expect(defaultTemplateFor("file")).toBe(DEFAULT_FILE_TEMPLATE);
    expect(defaultTemplateFor("folder")).toBe(DEFAULT_FOLDER_TEMPLATE);
  });
});

describe("0.2.36 打开链按类型分派", () => {
  function makeHost(template = "", results = [true]) {
    const opened: string[] = [];
    const logs: Array<{ route?: string; fidKind?: string; result: string }> = [];
    let index = 0;
    return {
      opened,
      logs,
      host: {
        mode: "app" as const,
        template,
        templateSource: template ? ("user" as const) : ("default" as const),
        userAgent:
          "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Version/17.0 Mobile/15E148 Safari/604.1",
        openUrl: async (url: string) => {
          opened.push(url);
          const result = results[index] ?? false;
          index += 1;
          return result;
        },
        copyLink: async () => true,
        log: (entry: { route?: string; fidKind?: string; result: string }) => logs.push(entry),
      },
    };
  }

  test("点文件：默认模板用 {fileFid} + docpdf，编码后无裸 #", async () => {
    const { host, opened, logs } = makeHost("", [true]);
    const result = await createQuarkOpenTarget(host)({
      path: "00-inbox/a.pdf",
      fid: FILE_FID,
      fileFid: FILE_FID,
      parentFid: FOLDER_FID,
    });
    expect(result).toBe("app");
    expect(opened[0]).toContain("qklink://");
    expect(opened[0]).toContain("docpdf");
    expect(opened[0]).not.toContain("#");
    expect(logs[0]).toMatchObject({ route: "docpdf", fidKind: "file", result: "app" });
  });

  test("点目录（无 fileFid）：默认模板用 {fid} + list/all", async () => {
    const { host, opened, logs } = makeHost("", [true]);
    const result = await createQuarkOpenTarget(host)({
      path: "00-inbox",
      fid: FOLDER_FID,
      parentFid: FOLDER_FID,
    });
    expect(result).toBe("app");
    expect(opened[0]).toContain("list%23%2Flist%2Fall");
    expect(logs[0]).toMatchObject({ route: "list", fidKind: "folder" });
  });

  test("失败回落：app 失败 → https 文件路由 → https 目录路由 → 复制", async () => {
    // app 失败、https 文件失败、https 目录成功
    const first = makeHost("", [false, false, true]);
    const result = await createQuarkOpenTarget(first.host)({
      path: "a.pdf",
      fid: FILE_FID,
      fileFid: FILE_FID,
      parentFid: FOLDER_FID,
    });
    expect(result).toBe("https");
    expect(first.opened[1]).toContain("#/docpdf/");
    expect(first.opened[2]).toContain("#/list/all/");

    // 全部 https 失败 → 复制（复制的是文件路由）
    const second = makeHost("", [false, false, false]);
    const copied = await createQuarkOpenTarget(second.host)({
      path: "a.pdf",
      fid: FILE_FID,
      fileFid: FILE_FID,
      parentFid: FOLDER_FID,
    });
    expect(copied).toBe("copied");
  });
});

describe("0.2.36 测试器第三阶段（真实 PDF 路由）", () => {
  test("≥5 条、编号唯一，含 docpdf/open/裸 https/只编 #/目录对照", () => {
    const candidates = buildRouteCandidates({ fileFid: FILE_FID, folderFid: FOLDER_FID });
    expect(candidates.length).toBeGreaterThanOrEqual(5);
    const ids = candidates.map((candidate) => candidate.caseId);
    expect(new Set(ids).size).toBe(ids.length);
    const urls = candidates.map((candidate) => candidate.url).join("\n");
    expect(urls).toContain("docpdf");
    expect(urls).toContain("quark://open?url=");
    expect(urls).toContain("https://pan.quark.cn/list#/docpdf/"); // 裸 https 对照
    expect(urls).toContain("list%23%2Flist%2Fall"); // 目录对照
    for (const candidate of candidates) {
      expect(candidate.url).not.toMatch(/\/s(\/|$)/);
      expect(candidate.url.toLowerCase()).not.toContain("share");
    }
  });

  test("文件候选模板含 {fileFid}；目录候选模板含 {fid}", () => {
    const candidates = buildRouteCandidates({ fileFid: FILE_FID, folderFid: FOLDER_FID });
    const file = candidates.find((candidate) => candidate.url.includes("docpdf") && candidate.encoded)!;
    expect(candidateTemplate4(file)).toContain("{fileFid}");
    const folder = candidates.find((candidate) => candidate.url.includes("list%23%2Flist%2Fall"))!;
    expect(candidateTemplate4(folder)).toContain("{fid}");
  });
});
