import { labs } from "./assessment.js";
// Compare the same final URL and device only. Missing metrics are not zero samples.
export function series(history, url, key, device) {
  return history
    .filter((d) => d.url === url)
    .map((d) => {
      const run = labs(d).find((r) => r.device === device);
      const lab = !["TTFB", "DNS", "bytes"].includes(key);
      const value =
        key === "TTFB"
          ? d.ttfb
          : key === "DNS"
            ? d.dns.ms
            : key === "bytes"
              ? d.bytes
              : key === "performance"
                ? run?.scores.performance
                : run?.metrics[key];
      return {
        date: lab ? run?.date : d.checkedAt,
        value,
        source: lab ? run?.source : "",
      };
    })
    .filter(
      (x) => Number.isFinite(x.value) && Number.isFinite(Date.parse(x.date)),
    )
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date))
    .filter((x, i, a) => i === 0 || x.date !== a[i - 1].date);
}
