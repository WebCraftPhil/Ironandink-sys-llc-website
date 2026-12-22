# A2P 10DLC Customer Care Campaign Registration Materials (Bird & Telnyx)

**Business / Brand:** Iron and Ink Systems LLC (Manchester, NH)  
**Brand & Business Registration:** Approved with both Bird (preferred provider) and Telnyx (secondary provider)  
**Campaign Registration Status:** Pending / Not yet approved (do not enable live SMS until campaign approval and number linking are verified)  
**Reference:** [Bird 10DLC Registration Guide](https://bird.com/docs/guides/sms/10dlc) &middot; [Bird 10DLC Campaign Registration Docs](https://docs.bird.com/applications/enable-channels/sms/sms-10dlc/campaign-registration)

---

## 1. Recommended Campaign Use Case

- **Primary / Preferred Provider:** Bird (MessageBird)
- **Secondary Provider:** Telnyx
- **Use Case:** `Customer Care`
- **Vertical:** `Technology`
- **Program Name:** Iron and Ink Systems LLC Customer Care
- **Message Content Flags:**
  - Embedded links: **No** (sample messages and replies avoid links and never use public URL shorteners such as `bit.ly`)
  - Embedded phone numbers: **Yes** (support phone `(603) 497-7601` appears in `HELP` / support replies)
  - Age-gated content: **No**
  - Direct lending / loan arrangement: **No**

---

## 2. Campaign Description

> Iron and Ink Systems LLC uses this Customer Care campaign to send one-to-one inquiry responses, support follow-ups, and consented missed-call follow-up texts to prospective and current local service-business clients who explicitly opt in on our website forms. No promotional blasts or third-party marketing messages are sent.

*(297 characters — satisfies TCR/Bird/Telnyx minimum of 40 characters.)*

---

## 3. Opt-In & Message Flow Description

### Implemented Functionality (Live in `dev` Codebase)
- **Web Form Opt-In:** Visitors on `https://ironandinksystems.com/` (`#lead-capture` / home form), `https://ironandinksystems.com/demo/`, and `https://ironandinksystems.com/lead-leak-audit/` (visible on initial page render without requiring completion of the 5 audit questions; if the audit is completed, `audit_score` and `audit_breakdown` attach to the same single form) see an **optional, unchecked-by-default** SMS consent checkbox (`sms_consent`), independent of the optional email marketing checkbox.
- **Full Disclosure at Point of Collection:** Next to the checkbox, visitors see the standardized legal entity name (`Iron and Ink Systems LLC`), message purpose (`customer-care texts ... about this inquiry, including a follow-up if I call and you miss me (missed-call text-back)`), `Message frequency varies.`, `Message and data rates may apply.`, `Reply STOP to opt out or HELP for help.`, `Consent is not a condition of purchase.`, and direct links to the [Privacy Policy](https://ironandinksystems.com/privacy/) and [Terms of Service](https://ironandinksystems.com/terms/).
- **Durable Audit Persistence:** Submissions are validated by `/api/lead` (protected by Cloudflare Turnstile and rate limiting) and stored in Supabase PostgreSQL with `sms_consent` boolean, `marketing_consent` boolean, `consent_version` (`v1.4-2026-12-email-sms-legal-name`), full `consent_text`, and server-generated timestamps (`created_at` / `consent_timestamp`). Declining SMS consent (`sms_consent: false`) does **not** block form submission.

### Important Compliance Rule: Inbound Phone Calls Alone Are Not Sufficient Consent
- Per US A2P 10DLC carrier rules and Bird/Telnyx guidance, **an inbound phone call alone does not constitute verifiable written SMS consent** for unsolicited automated missed-call text-backs to unknown first-time callers.
- **Policy:** Automated missed-call follow-up texts under this campaign are sent **only** when the caller has a prior, recorded opt-in (e.g., `sms_consent: true` from our web form, or a separate verifiable opt-in such as texting `START` after viewing the disclosure).

### Campaign Message Flow Field (Copy-Paste for Bird & Telnyx)

> Prospective and existing clients opt in by checking an optional, unchecked-by-default SMS consent checkbox on our public website forms (`https://ironandinksystems.com/demo/`, `https://ironandinksystems.com/`, and `https://ironandinksystems.com/lead-leak-audit/`), which displays our legal business name (Iron and Ink Systems LLC), message purpose, variable frequency, message and data rates notice, STOP/HELP instructions, and links to our Privacy Policy and Terms of Service. Consent is logged with a timestamp and version in our database. Inbound callers without prior recorded consent do not receive automated SMS.

---

## 4. Three Representative Customer-Care SMS Examples

1. **Web Inquiry Follow-Up:**
   > `Hi Jordan, this is Phil at Iron and Ink Systems LLC following up on your demo request. Are you free for a quick call today or tomorrow? Reply STOP to opt out or HELP for help.`

2. **Consented Missed-Call Follow-Up:**
   > `Hi Jordan, sorry we missed your call at Iron and Ink Systems LLC. How can we help with your inquiry today? Reply STOP to opt out or HELP for help.`

3. **Support / Scheduling Confirmation:**
   > `Iron and Ink Systems LLC: Thanks for reaching out to support. We have received your update and will follow up within one business day. Reply STOP to opt out or HELP for help.`

---

## 5. Proposed Keyword Configuration & Responses (Bird & Telnyx)

*Status: **Proposed** — to be configured in Bird (preferred) and Telnyx (secondary) during campaign registration / keyword setup.*

### Telnyx & Bird Keyword Mapping
- **Opt-In / Resubscription Keywords:** `START`, `UNSTOP`
- **Opt-Out Keywords:** `STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`
- **Help Keyword:** `HELP`

### Auto-Reply Messages
- **Opt-In / Resubscription (`START`, `UNSTOP`):**
  > `Iron and Ink Systems LLC Customer Care: You are opted in to receive customer-care and inquiry follow-up texts. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out.`

- **Opt-Out (`STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`):**
  > `Iron and Ink Systems LLC: You have been unsubscribed and will receive no further SMS messages from us. For assistance, email hello@ironandinksystems.com or call (603) 497-7601.`

- **Help (`HELP`):**
  > `Iron and Ink Systems LLC Customer Care: For support with your inquiry or account, email hello@ironandinksystems.com or call (603) 497-7601. Msg & data rates may apply. Reply STOP to opt out.`

---

## 6. Public URLs for Registration

- **Primary Consent Form (Demo):** `https://ironandinksystems.com/demo/`
- **Home Consent Form:** `https://ironandinksystems.com/`
- **Lead Leak Audit Consent Form:** `https://ironandinksystems.com/lead-leak-audit/`
- **Privacy Policy:** `https://ironandinksystems.com/privacy/`
- **Terms of Service:** `https://ironandinksystems.com/terms/`

---

## 7. Compliance Screenshots & Supporting Evidence

### Pre-Submission Findings Resolved (`dev` branch)
Bird's automated campaign reviewer previously flagged two issues on `https://ironandinksystems.com/lead-leak-audit/`:
1. The initial public page render did not display SMS consent disclosures or an accessible opt-in form because `LeadCaptureForm` was gated behind completing all 5 audit questions.
2. The prior Lead Leak Audit screenshot showed only the initial audit questions without the SMS consent form.

**Resolution:** `components/LeadLeakAuditClient.tsx` now renders `LeadCaptureForm` immediately on the initial `/lead-leak-audit/` page load (reusing `SMS_CONSENT_TEXT` and all Turnstile/Supabase consent protections), while preserving the interactive 5-area audit above it and attaching `audit_score`/`audit_breakdown` to the same form once answered.

### Clean Screenshot Inventory (Cookie Banner Dismissed)
- **Demo SMS Opt-In Form (Desktop, 1280×900):** `.impeccable/review/10dlc/demo-sms-opt-in-desktop.png`
- **Demo SMS Opt-In Form (Mobile, 390×844):** `.impeccable/review/10dlc/demo-sms-opt-in-mobile.png`
- **Lead Leak Audit SMS Opt-In Form (Desktop, 1280×900):** `.impeccable/review/10dlc/lead-leak-audit-sms-opt-in-desktop.png`
- **Lead Leak Audit SMS Opt-In Form (Mobile, 390×844):** `.impeccable/review/10dlc/lead-leak-audit-sms-opt-in-mobile.png`
- **Privacy Policy (Desktop, 1280×900):** `.impeccable/review/10dlc/privacy-policy-desktop.png`
- **Terms of Service (Desktop, 1280×900):** `.impeccable/review/10dlc/terms-of-service-desktop.png`

---

## 8. Pre-Messaging Checklist Across Bird & Telnyx (Implemented vs. Pending)

### Completed / Implemented on Website (`dev` branch)
- [x] Legal entity name standardized to `Iron and Ink Systems LLC` across compliance disclosures, Privacy Policy, Terms of Service, and campaign docs (`CONSENT_VERSION` incremented to `v1.4-2026-12-email-sms-legal-name`).
- [x] Unchecked-by-default, optional SMS consent checkbox independent of email marketing (`components/LeadCaptureForm.tsx`), visible on initial render across `/`, `/demo/`, and `/lead-leak-audit/`.
- [x] Privacy Policy updated with explicit SMS opt-in/consent non-sharing exclusion and both **Bird** (preferred) and **Telnyx** (secondary) subprocessor disclosures (`app/privacy/page.tsx`).
- [x] Terms of Service updated with provider-agnostic `Iron and Ink Systems LLC Customer Care` SMS section (`app/terms/page.tsx`).
- [x] Server-side consent persistence (`sms_consent`, `consent_version`, `consent_text`, timestamps) in Supabase (`app/api/lead/route.ts`).

### Pending Before Live SMS Activation
- [ ] **Deploy `dev` changes to production (`ironandinksystems.com`)** after review/approval so TCR/carrier reviewers see the updated `/lead-leak-audit/`, `/privacy/`, and `/terms/` pages live.
- [ ] **Submit the `Customer Care` 10DLC campaign** in Bird (preferred) and Telnyx (secondary, `Technology` vertical) and wait for explicit campaign approval.
- [ ] **Configure `START`, `UNSTOP`, `STOP`, `STOPALL`, `UNSUBSCRIBE`, `CANCEL`, `END`, `QUIT`, and `HELP` keyword replies** in Bird and Telnyx.
- [ ] **Link US 10DLC sending numbers** to the approved campaign(s) and verify active carrier status (plus US destination enabled in Bird).
- [ ] **Enforce shared consent and suppression across both providers:** Before dispatching any automated SMS via Bird or Telnyx, n8n / webhook handlers must verify `sms_consent === true` in Supabase and honor opt-out (`STOP`) suppressions synchronized across both Bird and Telnyx so a user who opts out on one provider is immediately suppressed on both.
