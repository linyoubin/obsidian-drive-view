/**
 * 0.2.37：fid 对照测试（用户真样本 vs 我们索引里的 fid）。
 *
 * 背景：0.2.36 的 #1/#2/#3/#5 都进了 App 但空白 → 路由格式可能对，fid 可能不对。
 * 用户真样本：`https://pan.quark.cn/list#/docpdf/1552063ef7084b8bae279374310b753c`
 * 路径：`00-inbox/SandStone IDATA V3.8.14 安装和升级指南.pdf`
 *
 * 测试器同时生成：
 *   - 组 S（硬编码真样本 fid）：S1 裸 https / S2 webview 编码 / S3 open 编码
 *   - 组 I（从索引按路径取 fid）：I1/I2/I3 同三条
 * 两组 URL 除 fid 段外必须完全一致，才能证明差异只来自 fid。
 */

import { describe, expect, test } from "bun:test";

import {
  SAMPLE_FILE,
  buildSampleCandidates,
  candidateTemplate5,
  formatFidCompareLog,
  indexFidForPath,
} from "../src/adapter/DeepLinkTester5";

const INDEX_FID = "4e5cda2d01544632b54129bf61c22abb";

describe("0.2.37 样本模式候选", () => {
  test("6 条（S1-S3 / I1-I3）、编号唯一、组标签清晰", () => {
    const candidates = buildSampleCandidates({ sampleFid: SAMPLE_FILE.fid, indexFid: INDEX_FID });
    expect(candidates.length).toBe(6);
    const ids = candidates.map((candidate) => candidate.caseId);
    expect(new Set(ids).size).toBe(6);
    expect(candidates.filter((candidate) => candidate.group === "sample").length).toBe(3);
    expect(candidates.filter((candidate) => candidate.group === "index").length).toBe(3);
    // 顺序：S1/S2/S3 先，I1/I2/I3 后
    expect(candidates[0].group).toBe("sample");
    expect(candidates[3].group).toBe("index");
  });

  test("两组 URL 除 fid 外完全一致（S1 与 I1 只差 fid 段）", () => {
    const candidates = buildSampleCandidates({ sampleFid: SAMPLE_FILE.fid, indexFid: INDEX_FID });
    const byId = new Map(candidates.map((candidate) => [candidate.id, candidate]));
    for (const suffix of ["1", "2", "3"]) {
      const s = byId.get(`S${suffix}`)!;
      const i = byId.get(`I${suffix}`)!;
      expect(s.url.replace(SAMPLE_FILE.fid, INDEX_FID)).toBe(i.url);
    }
    // fid 不在 URL 里（防泄露）
    expect(candidates[0].url).toContain(SAMPLE_FILE.fid);
  });

  test("无索引 fid → 只有 S1-S3；模板含 {fileFid}", () => {
    const onlySample = buildSampleCandidates({ sampleFid: SAMPLE_FILE.fid, indexFid: "" });
    expect(onlySample.length).toBe(3);
    const s2 = onlySample[1];
    expect(candidateTemplate5(s2)).toContain("{fileFid}");
    expect(candidateTemplate5(s2)).not.toContain("#"); // 编码后模板无裸 #
  });
});

describe("0.2.37 索引 fid 提取与对照日志", () => {
  test("给定假条目 {path,fid} → 返回 fid；路径容错（带前导斜杠/仅文件名）", () => {
    const entries = [{ path: SAMPLE_FILE.path, fid: "x" }];
    expect(indexFidForPath(entries, SAMPLE_FILE.path)).toBe("x");
    expect(indexFidForPath([{ path: `/${SAMPLE_FILE.path}`, fid: "y" }], SAMPLE_FILE.path)).toBe("y");
    expect(indexFidForPath([{ path: "other/foo.pdf", fid: "z" }], SAMPLE_FILE.path)).toBe("");
  });

  test("对照日志字段齐全：sample/index/equal/indexPath/indexFidNotFound", () => {
    const same = formatFidCompareLog({
      sample: SAMPLE_FILE.fid,
      index: SAMPLE_FILE.fid,
      indexPath: SAMPLE_FILE.path,
      found: true,
    });
    expect(same).toMatchObject({ sample: SAMPLE_FILE.fid, index: SAMPLE_FILE.fid, equal: true, indexFidNotFound: false });
    expect(same.indexPath).toBe(SAMPLE_FILE.path);

    const missing = formatFidCompareLog({ sample: SAMPLE_FILE.fid, index: "", indexPath: SAMPLE_FILE.path, found: false });
    expect(missing).toMatchObject({ index: "-", equal: false, indexFidNotFound: true });

    const different = formatFidCompareLog({
      sample: SAMPLE_FILE.fid,
      index: INDEX_FID,
      indexPath: SAMPLE_FILE.path,
      found: true,
    });
    expect(different.equal).toBe(false);
  });
});
