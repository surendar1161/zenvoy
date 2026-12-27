import { describe, expect, it } from "vitest";
import {
  contractSignedEmail, escapeHtml, formAnswersBlock, proposalAcceptedEmail, proposalSignedEmail,
} from "../lib/email-templates";

// PRD 11: the owner's "signed" and "accepted" emails list the client's answers.
// Answers are typed by the client, so they must be HTML-escaped. Pure, no network.
const rows = [
  { label: "Legal name", value: "Acme <script>alert(1)</script> & Co" },
  { label: "Billing address", value: "12 Main St\nPune" },
];

describe("formAnswersBlock", () => {
  it("is empty without answers", () => {
    expect(formAnswersBlock(undefined)).toBe("");
    expect(formAnswersBlock([])).toBe("");
  });
  it("escapes client text and keeps line breaks", () => {
    const html = formAnswersBlock(rows);
    expect(html).toContain("Client details");
    expect(html).not.toContain("<script>");
    expect(html).toContain("Acme &lt;script&gt;alert(1)&lt;/script&gt; &amp; Co");
    expect(html).toContain("12 Main St<br/>Pune");
  });
  it("escapes quotes too", () => {
    expect(escapeHtml(`"a" 'b'`)).toBe("&quot;a&quot; &#39;b&#39;");
  });
});

describe("owner emails include the answers", () => {
  const base = { documentId: "d1", signedAt: "2026-12-20T10:00:00Z", unsubscribeUrl: "https://x/u" };
  it("proposal signed", () => {
    const { html } = proposalSignedEmail({ ...base, signerName: "Ana", documentType: "proposal", formAnswerRows: rows });
    expect(html).toContain("Client details");
    expect(html).toContain("12 Main St<br/>Pune");
  });
  it("contract signed", () => {
    expect(contractSignedEmail({ ...base, signerName: "Ana", formAnswerRows: rows }).html).toContain("Client details");
  });
  it("proposal accepted", () => {
    expect(proposalAcceptedEmail({ ...base, acceptorName: "Ana", documentType: "proposal", formAnswerRows: rows }).html).toContain("Client details");
  });
  it("is unchanged when the document has no form", () => {
    expect(proposalSignedEmail({ ...base, signerName: "Ana", documentType: "proposal" }).html).not.toContain("Client details");
  });
});
