import { ImageResponse } from "next/og";

export const runtime = "nodejs";
export const alt = "VERITAS AI — LLM Risk Monitoring & Release Governance";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#0E1319",
          color: "#F1EFEA",
          padding: "64px 72px",
          border: "1px solid #26313E",
          fontFamily: "system-ui, sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "4px",
                border: "1px solid #3D4E63",
                backgroundColor: "#141A22",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "20px",
                fontWeight: 700,
                color: "#6EB0E6",
              }}
            >
              V
            </div>
            <span
              style={{
                fontSize: "20px",
                fontWeight: 600,
                letterSpacing: "0.08em",
              }}
            >
              VERITAS AI
            </span>
          </div>
          <span
            style={{
              fontSize: "14px",
              color: "#8792A0",
              letterSpacing: "0.14em",
              textTransform: "uppercase",
            }}
          >
            LLM METROLOGY &amp; RELEASE GOVERNANCE
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 500,
              lineHeight: 1.08,
              letterSpacing: "-0.02em",
              maxWidth: "960px",
            }}
          >
            Ship production LLMs backed by statistical proof.
          </div>
          <div
            style={{
              fontSize: "24px",
              color: "#B4BCC6",
              maxWidth: "880px",
              lineHeight: 1.4,
            }}
          >
            Pre-egress PII redaction, immutable prompt versioning, paired Wilcoxon CI gates, and PostgreSQL row-level tenant isolation.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            gap: "24px",
            borderTop: "1px solid #26313E",
            paddingTop: "24px",
            fontSize: "16px",
            color: "#6EB0E6",
          }}
        >
          <span>MIT Self-Hosted &amp; Enterprise</span>
          <span style={{ color: "#3D4E63" }}>|</span>
          <span>Wilcoxon + Cliff&apos;s Delta Gates</span>
          <span style={{ color: "#3D4E63" }}>|</span>
          <span>SR 11-7 Control Mapping</span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
