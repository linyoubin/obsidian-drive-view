/**
 * 0.2.38：夸克官方唤端协议（源码出处：g.alicdn.com/bloom-pages/mobile-entry-97/js/index.02930.js）。
 *
 * 源码里的 `toBuwang({channel, ucLink})` 使用：
 *   iOS:     qklink://www.uc.cn/656bdcddd4758b39206a8181c91a7d14?src_pkg=kuake&src_ch=<ch>&action=open_url&url=<encodeURIComponent(inner)>
 *   Android: uclink://www.uc.cn/b20b84fd735a8dd3f7541129bacc4e9a?src_pkg=kuake&src_ch=<ch>&action=open_url&url=<encodeURIComponent(inner)>
 * 以及 pkgName → ulcall 路径映射：`com.quark.browser → quarkbrowser`、`com.quark.clouddrive → quarkcloud`；
 * 通用唤端端点 `https://unet.ucweb.com/<映射名>/ulcall?st_name=JSSDK&appkey=<appID>&ch=<ch>&bid=<adBid>&pkg=<pkg>&fr=ios&fromULcall=1&ucLink=<编码后的 scheme>&downLink=<回退页>`。
 *
 * 目标内层一律用已验证路由：文件 `#/docpdf/<fileFid>`、目录 `#/list/all/<folderFid>`（整体编码）。
 * 不创建分享（无 `/s/`、无 share API）。
 */

export const IOS_APPKEY = "656bdcddd4758b39206a8181c91a7d14";
export const ANDROID_APPKEY = "b20b84fd735a8dd3f7541129bacc4e9a";
export const QUARK_SRC_CH = "obsidian";
export const SAMPLE_FID = "1552063ef7084b8bae279374310b753c";

export const IOS_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";
export const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36";

export type QuarkPlatform = "ios" | "android";

/** 根据 UA 判断平台；未知返回 null（调用方回退 https）。 */
export function detectQuarkPlatform(userAgent: string): QuarkPlatform | null {
  const ua = String(userAgent ?? "");
  if (/iphone|ipad|ipod/i.test(ua)) return "ios";
  if (/android/i.test(ua)) return "android";
  return null;
}

function restorePlaceholders(encoded: string): string {
  return encoded
    .replace(/%7Bfid%7D/gi, "{fid}")
    .replace(/%7BfileFid%7D/gi, "{fileFid}")
    .replace(/%7BrootFid%7D/gi, "{rootFid}");
}

function appLinkTemplate(template: string, platform: QuarkPlatform): string {
  const encoded = restorePlaceholders(encodeURIComponent(template));
  const prefix =
    platform === "ios"
      ? `qklink://www.uc.cn/${IOS_APPKEY}`
      : `uclink://www.uc.cn/${ANDROID_APPKEY}`;
  return `${prefix}?src_pkg=kuake&src_ch=${QUARK_SRC_CH}&action=open_url&url=${encoded}`;
}

/** 生成夸克浏览器深链（iOS qklink / Android uclink）；未知平台返回 null。 */
export function buildQuarkAppLink(innerUrl: string, platform: QuarkPlatform | null): string | null {
  if (!platform) return null;
  return appLinkTemplate(String(innerUrl ?? ""), platform);
}

/** 生成「含占位符」的夸克浏览器深链模板（确认可用后写入设置）。 */
export function buildQuarkAppTemplate(template: string, platform: QuarkPlatform | null): string | null {
  if (!platform) return null;
  return appLinkTemplate(String(template ?? ""), platform);
}

export type UlcallApp = "browser" | "clouddrive";

const ULCALL_NAME: Record<UlcallApp, string> = {
  browser: "quarkbrowser",
  clouddrive: "quarkcloud",
};
const ULCALL_PKG: Record<UlcallApp, string> = {
  browser: "com.quark.browser",
  clouddrive: "com.quark.clouddrive",
};
const ULCALL_BID: Record<UlcallApp, string> = {
  browser: "997", // iOS 源码 adBid；Android 源码为 36734
  clouddrive: "36734",
};

function ulcallParams(
  scheme: string,
  downLink: string,
  platform: QuarkPlatform,
  app: UlcallApp,
  restore: boolean
): string {
  const appKey = platform === "ios" ? IOS_APPKEY : ANDROID_APPKEY;
  const encode = (text: string): string => {
    const encoded = encodeURIComponent(text);
    return restore ? restorePlaceholders(encoded) : encoded;
  };
  return [
    "st_name=JSSDK",
    `appkey=${appKey}`,
    `ch=${QUARK_SRC_CH}`,
    `bid=${ULCALL_BID[app]}`,
    `pkg=${ULCALL_PKG[app]}`,
    `fr=${platform}`,
    "fromULcall=1",
    `ucLink=${encode(scheme)}`,
    `downLink=${encode(downLink)}`,
  ].join("&");
}

/** 生成 iOS 通用唤端 ulcall 链接；`platform` 仅影响 fr/appkey。 */
export function buildUlcallLink(
  innerUrl: string,
  options: { platform: QuarkPlatform; app: UlcallApp }
): string {
  const scheme = appLinkTemplate(String(innerUrl ?? ""), options.platform);
  const params = ulcallParams(scheme, String(innerUrl ?? ""), options.platform, options.app, false);
  return `https://unet.ucweb.com/${ULCALL_NAME[options.app]}/ulcall?${params}`;
}

/** 生成含占位符的 ulcall 模板。 */
export function buildUlcallTemplate(
  template: string,
  options: { platform: QuarkPlatform; app: UlcallApp }
): string {
  const scheme = appLinkTemplate(String(template ?? ""), options.platform);
  const params = ulcallParams(scheme, String(template ?? ""), options.platform, options.app, true);
  return `https://unet.ucweb.com/${ULCALL_NAME[options.app]}/ulcall?${params}`;
}

export interface AppLinkCandidate {
  caseId: number;
  id: string;
  label: string;
  /** 实际发出的完整串。 */
  url: string;
  /** 确认可用后写入的模板（含 {fileFid}）。 */
  template: string;
  scheme: "qklink" | "uclink" | "ulcall";
}

/**
 * 测试器 K1-K4（样本 fid）：
 *   K1 qklink（iOS 夸克浏览器）
 *   K2 uclink（Android 夸克浏览器）
 *   K3 ulcall + quarkbrowser
 *   K4 ulcall + quarkcloud（夸克网盘 App）
 */
export function buildSampleAppLinkCandidates(input: {
  fileFid: string;
  platform: QuarkPlatform;
}): AppLinkCandidate[] {
  const route = `https://pan.quark.cn/list#/docpdf/${input.fileFid}`;
  const routeTemplate = "https://pan.quark.cn/list#/docpdf/{fileFid}";
  const iosLink = buildQuarkAppLink(route, "ios")!;
  const iosTemplate = buildQuarkAppTemplate(routeTemplate, "ios")!;
  const androidLink = buildQuarkAppLink(route, "android")!;
  const androidTemplate = buildQuarkAppTemplate(routeTemplate, "android")!;
  const k1: AppLinkCandidate = {
    caseId: 1,
    id: "K1",
    label: "K1 qklink（iOS 夸克浏览器，官方源码）",
    url: iosLink,
    template: iosTemplate,
    scheme: "qklink",
  };
  const k2: AppLinkCandidate = {
    caseId: 2,
    id: "K2",
    label: "K2 uclink（Android 夸克浏览器，官方源码）",
    url: androidLink,
    template: androidTemplate,
    scheme: "uclink",
  };
  const k3: AppLinkCandidate = {
    caseId: 3,
    id: "K3",
    label: "K3 ulcall + quarkbrowser（iOS 通用唤端兜底）",
    url: buildUlcallLink(route, { platform: "ios", app: "browser" }),
    template: buildUlcallTemplate(routeTemplate, { platform: "ios", app: "browser" }),
    scheme: "ulcall",
  };
  const k4: AppLinkCandidate = {
    caseId: 4,
    id: "K4",
    label: "K4 ulcall + quarkcloud（夸克网盘 App）",
    url: buildUlcallLink(route, { platform: "ios", app: "clouddrive" }),
    template: buildUlcallTemplate(routeTemplate, { platform: "ios", app: "clouddrive" }),
    scheme: "ulcall",
  };
  return [k1, k2, k3, k4];
}
