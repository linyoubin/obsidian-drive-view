/**
 * 0.2.38：官方唤端协议（夸克移动唤端 JS 源码）。
 *
 * 源码（g.alicdn.com/bloom-pages/mobile-entry-97/js/index.02930.js）给出：
 *   iOS:    qklink://www.uc.cn/656bdcddd4758b39206a8181c91a7d14?src_pkg=kuake&src_ch=<ch>&action=open_url&url=<encoded>
 *   Android:uclink://www.uc.cn/b20b84fd735a8dd3f7541129bacc4e9a?src_pkg=kuake&src_ch=<ch>&action=open_url&url=<encoded>
 *   ulcall: https://unet.ucweb.com/<quarkbrowser|quarkcloud>/ulcall?...&pkg=...&ucLink=<encoded scheme>
 * 目标内层用已验证文件路由 `#/docpdf/<fileFid>`。
 */

import { describe, expect, test } from "bun:test";

import {
  IOS_UA,
  ANDROID_UA,
  SAMPLE_FID,
  buildQuarkAppLink,
  buildQuarkAppTemplate,
  buildSampleAppLinkCandidates,
  buildUlcallLink,
  detectQuarkPlatform,
  IOS_APPKEY,
  ANDROID_APPKEY,
} from "../src/adapter/QuarkAppLink";
import { buildQuarkUrl } from "../src/adapter/QuarkUrl";

const FILE_URL = buildQuarkUrl({ kind: "file", fid: SAMPLE_FID });

describe("0.2.38 官方唤端链接", () => {
  test("系统判断：iOS → ios；Android → android；未知 → null", () => {
    expect(detectQuarkPlatform(IOS_UA)).toBe("ios");
    expect(detectQuarkPlatform(ANDROID_UA)).toBe("android");
    expect(detectQuarkPlatform("Mozilla/5.0 (Windows NT 10.0)")).toBe(null);
  });

  test("iOS → qklink；Android → uclink；未知 → null；url= 解码后等于文件路由", () => {
    const ios = buildQuarkAppLink(FILE_URL, "ios")!;
    expect(ios.startsWith("qklink://www.uc.cn/")).toBe(true);
    expect(ios).toContain(IOS_APPKEY);
    expect(ios).toContain("src_pkg=kuake");
    expect(ios).toContain("action=open_url");
    const iosUrl = new URL(ios.replace("qklink://", "https://"));
    expect(decodeURIComponent(iosUrl.searchParams.get("url")!)).toBe(FILE_URL);

    const android = buildQuarkAppLink(FILE_URL, "android")!;
    expect(android.startsWith("uclink://www.uc.cn/")).toBe(true);
    expect(android).toContain(ANDROID_APPKEY);
    const androidUrl = new URL(android.replace("uclink://", "https://"));
    expect(decodeURIComponent(androidUrl.searchParams.get("url")!)).toBe(FILE_URL);

    expect(buildQuarkAppLink(FILE_URL, null)).toBe(null);
  });

  test("ulcall：ucLink 整体编码、pkg 正确，解码后仍指向文件路由", () => {
    const inner = buildQuarkAppLink(FILE_URL, "ios")!;
    const link = buildUlcallLink(FILE_URL, { platform: "ios", app: "browser" })!;
    expect(link.startsWith("https://unet.ucweb.com/quarkbrowser/ulcall?")).toBe(true);
    expect(link).toContain("pkg=com.quark.browser");
    expect(link).toContain("fromULcall=1");
    const parsed = new URL(link);
    const ucLink = parsed.searchParams.get("ucLink")!;
    // URLSearchParams 自动解码一层：ucLink 原值 = 原始 qklink 链接
    expect(ucLink).toBe(inner);
    expect(ucLink).toContain("qklink://");

    const cloud = buildUlcallLink(FILE_URL, { platform: "ios", app: "clouddrive" })!;
    expect(cloud.startsWith("https://unet.ucweb.com/quarkcloud/ulcall?")).toBe(true);
    expect(cloud).toContain("pkg=com.quark.clouddrive");
  });

  test("模板保留 {fileFid}，且不含裸 #", () => {
    const iosTemplate = buildQuarkAppTemplate("https://pan.quark.cn/list#/docpdf/{fileFid}", "ios")!;
    expect(iosTemplate).toContain("{fileFid}");
    expect(iosTemplate).not.toContain("#");
    expect(iosTemplate).toContain("%23");
  });
});

describe("0.2.38 测试器 K1-K4", () => {
  test("4 条、编号唯一：K1 qklink / K2 uclink / K3 ulcall browser / K4 ulcall clouddrive", () => {
    const candidates = buildSampleAppLinkCandidates({ fileFid: SAMPLE_FID, platform: "ios" });
    expect(candidates.length).toBe(4);
    expect(new Set(candidates.map((candidate) => candidate.caseId)).size).toBe(4);
    expect(candidates[0].url.startsWith("qklink://")).toBe(true);
    expect(candidates[1].url.startsWith("uclink://")).toBe(true);
    expect(candidates[2].url.startsWith("https://unet.ucweb.com/quarkbrowser/ulcall?")).toBe(true);
    expect(candidates[3].url.startsWith("https://unet.ucweb.com/quarkcloud/ulcall?")).toBe(true);
    // 每条 URL 都指向样本文件的 docpdf 路由（编码或编码两次）
    for (const candidate of candidates) {
      const decoded = decodeURIComponent(decodeURIComponent(candidate.url));
      expect(decoded).toContain("#/docpdf/");
      expect(candidate.url).not.toMatch(/\/s(\/|$)/);
    }
  });

  test("K1 模板写入后含 {fileFid}（未来文件可复用）", () => {
    const candidates = buildSampleAppLinkCandidates({ fileFid: SAMPLE_FID, platform: "ios" });
    expect(candidates[0].template).toContain("{fileFid}");
    expect(candidates[0].template).not.toContain("#");
    expect(candidates[2].template).toContain("%23");
  });
});
