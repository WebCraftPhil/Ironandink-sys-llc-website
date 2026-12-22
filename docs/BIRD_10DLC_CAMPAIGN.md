# Bird A2P 10DLC Customer Care Campaign Registration Materials

**Business / Brand:** Iron & Ink Systems LLC (Manchester, NH)  
**Brand & Business Registration:** Complete (per project status)  
**Campaign Registration:** Pending manual submission in Bird Dashboard  
**Reference:** [Bird 10DLC Registration Guide](https://bird.com/docs/guides/sms/10dlc) &middot; [Bird 10DLC Campaign Registration Docs](https://docs.bird.com/applications/enable-channels/sms/sms-10dlc/campaign-registration)

---

## 1. Recommended Campaign Use Case

- **Use Case:** `Customer Care`
- **Program Name:** Iron & Ink Systems LLC Customer Care
- **Message Content Flags:**
  - Embedded links: **No** (sample messages and replies avoid links and never use public URL shorteners such as `bit.ly`)
  - Embedded phone numbers: **Yes** (support phone `(603) 497-7601` appears in `HELP` / support replies)
  - Age-gated content: **No**
  - Direct lending / loan arrangement: **No**

---

## 2. Campaign Description

> Iron & Ink Systems LLC uses this Customer Care campaign to send one-to-one inquiry responses, support follow-ups, and consented missed-call follow-up texts to prospective and current local service-business clients who explicitly opt in on our website forms. No promotional blasts or third-party marketing messages are sent.

*(295 characters — satisfies TCR/Bird minimum of 40 characters.)*

---

## 3. Opt-In & Message Flow Description

### Implemented Functionality (Live in `dev` Codebase)
- **Web Form Opt-In:** Visitors on `https://ironandinksystems.com/` (`#lead-capture` / home form), `https://ironandinksystems.com/demo/`, and `https://ironandinksystems.com/lead-leak-audit/` (visible on initial page render without requiring completion of the 5 audit questions; if the audit is completed, `audit_score` and `audit_breakdown` attach to the same single form) see an **optional, unchecked-by-default** SMS consent checkbox (`sms_consent`), independent of the optional email marketing checkbox.
- **Full Disclosure at Point of Collection:** Next to the checkbox, visitors see the legal entity name (`Iron & Ink Systems LLC`), message purpose (`customer-care texts ... about this inquiry, including a follow-up if I call and you miss me (missed-call text-back)`), `Message frequency varies.`, `Message and data rates may apply.`, `Reply STOP to opt out or HELP for help.`, `Consent is not a condition of purchase.`, and direct links to the [Privacy Policy](https://ironandinksystems.com/privacy/) and [Terms of Service](https://ironandinksystems.com/terms/).
- **Durable Audit Persistence:** Submissions are validated by `/api/lead` (protected by Cloudflare Turnstile and rate limiting) and stored in Supabase PostgreSQL with `sms_consent` boolean, `marketing_consent` boolean, `consent_version`, full `consent_text`, and server-generated timestamps (`created_at` / `consent_timestamp`). Declining SMS consent (`sms_consent: false`) does **not** block form submission.

### Important Compliance Rule: Inbound Phone Calls Alone Are Not Sufficient Consent
- Per US A2P 10DLC carrier rules and Bird guidance, **an inbound phone call alone does not constitute verifiable written SMS consent** for unsolicited automated missed-call text-backs to unknown first-time callers.
- **Policy:** Automated missed-call follow-up texts under this campaign are sent **only** when the caller has a prior, recorded opt-in (e.g., `sms_consent: true` from our web form, or a separate verifiable opt-in such as texting `START` after viewing the disclosure).

### Campaign Message Flow Field (Copy-Paste for Bird Dashboard)

> Prospective and existing clients opt in by checking an optional, unchecked-by-default SMS consent checkbox on our public website forms (`https://ironandinksystems.com/demo/` and `https://ironandinksystems.com/`), which displays our legal business name (Iron & Ink Systems LLC), message purpose, variable frequency, message and data rates notice, STOP/HELP instructions, and links to our Privacy Policy and Terms of Service. Consent is logged with a timestamp and version in our database. Inbound callers without prior recorded consent do not receive automated SMS.

---

## 4. Three Representative Customer-Care SMS Examples

1. **Web Inquiry Follow-Up:**
   > `Hi Jordan, this is Phil at Iron & Ink Systems LLC following up on your demo request. Are you free for a quick call today or tomorrow? Reply STOP to opt out or HELP for help.`

2. **Consented Missed-Call Follow-Up:**
   > `Hi Jordan, sorry we missed your call at Iron & Ink Systems LLC. How can we help with your inquiry today? Reply STOP to opt out or HELP for help.`

3. **Support / Scheduling Confirmation:**
   > `Iron & Ink Systems LLC: Thanks for reaching out to support. We have received your update and will follow up within one business day. Reply STOP to opt out or HELP for help.`

*(All examples are 164–176 characters, written in English, contain no URL shorteners, and include brand identification and opt-out/help cues.)*

---

## 5. Proposed Keyword Responses (Pending Configuration in Bird)

*Status: **Proposed** — to be configured in Bird during campaign creation / keyword setup.*

- **Opt-In Confirmation (`START` / `UNSTOP` / `YES`):**
  > `Iron & Ink Systems LLC Customer Care: You are opted in to receive customer-care and inquiry follow-up texts. Message frequency varies. Msg & data rates may apply. Reply HELP for help or STOP to opt out.`

- **Opt-Out (`STOP` / `END` / `CANCEL` / `UNSUBSCRIBE` / `QUIT`):**
  > `Iron & Ink Systems LLC: You have been unsubscribed and will receive no further SMS messages from us. For assistance, email hello@ironandinksystems.com or call (603) 497-7601.`

- **Help (`HELP` / `INFO`):**
  > `Iron & Ink Systems LLC Customer Care: For support with your inquiry or account, email hello@ironandinksystems.com or call (603) 497-7601. Msg & data rates may apply. Reply STOP to opt out.`

---

## 6. Public URLs for Registration

- **Primary Consent Form (Demo):** `https://ironandinksystems.com/demo/`
- **Home Consent Form:** `https://ironandinksystems.com/`
- **Lead Leak Audit Consent Form:** `https://ironandinksystems.com/lead-leak-audit/`
- **Privacy Policy:** `https://ironandinksystems.com/privacy/`
- **Terms of Service:** `https://ironandinksystems.com/terms/`

---

## 7. Required Screenshots & Supporting Evidence

Because our opt-in form is on public web pages (`https://ironandinksystems.com/demo/` and `https://ironandinksystems.com/`), attachments in Bird are optional per Bird's 10DLC guide, though attaching a clean capture of the web opt-in form is recommended to avoid reviewer ambiguity:

### Pre-Submission Findings Resolved (`dev` branch)
Bird's automated campaign reviewer flagged two issues on `https://ironandinksystems.com/lead-leak-audit/`:
1. The initial public page render did not display SMS consent disclosures or an accessible opt-in form because `LeadCaptureForm` was previously gated behind completing all 5 audit questions.
2. The prior Lead Leak Audit screenshot showed only the initial audit questions without the SMS consent form.

**Resolution:** `components/LeadLeakAuditClient.tsx` now renders `LeadCaptureForm` immediately on the initial `/lead-leak-audit/` page load (reusing `SMS_CONSENT_TEXT` and all Turnstile/Supabase consent protections), while preserving the interactive 5-area audit above it and attaching `audit_score`/`audit_breakdown` to the same form once answered.

- **Desktop SMS Opt-In Form (`/demo/`, `1280×900`, cookie banner dismissed):** `.impeccable/review/10dlc-demo/1280x900-full.png` — shows unchecked SMS consent checkbox, full disclosure, and Privacy Policy / Terms links.
- **Mobile SMS Opt-In Form (`/demo/`, `390×844`, cookie banner dismissed):** `.impeccable/review/10dlc-demo/390x844-full.png` — shows mobile form layout with unchecked SMS checkbox and policy links.
- **Desktop Lead Leak Audit Opt-In Form (`/lead-leak-audit/`, `1280×900`, initial render):** `.impeccable/review/10dlc-lead-leak-audit/1280x900-full.png` — shows the audit questions and the always-visible `LeadCaptureForm` with unchecked SMS consent checkbox, full disclosure, and policy links.
- **Mobile Lead Leak Audit Opt-In Form (`/lead-leak-audit/`, `390×844`, initial render):** `.impeccable/review/10dlc-lead-leak-audit/390x844-full.png` — shows the mobile Lead Leak Audit initial render with the SMS opt-in form and full disclosures.
- **Privacy Policy (`/privacy/`, `1280×900`, cookie banner dismissed):** `.impeccable/review/10dlc-privacy/1280x900-full.png` — shows Section 2 (third-party SMS opt-in/consent exclusion) and Section 3 (Bird subprocessor disclosure).
- **Terms of Service (`/terms/`, `1280×900`, cookie banner dismissed):** `.impeccable/review/10dlc-terms/1280x900-full.png` — shows Section 3 (`Iron & Ink Systems LLC Customer Care` SMS terms).

---

## 8. Pre-Messaging Checklist in Bird (Implemented vs. Pending)

### Completed / Implemented on Website (`dev` branch)
- [x] Legal business name (`Iron & Ink Systems LLC`), purpose, frequency, rates, `STOP`, `HELP`, and non-purchase condition in `SMS_CONSENT_TEXT` (`lib/constants.ts`).
- [x] Unchecked-by-default, optional SMS consent checkbox independent of email marketing (`components/LeadCaptureForm.tsx`).
- [x] Privacy Policy updated with explicit SMS opt-in/consent non-sharing exclusion and Bird subprocessor disclosure (`app/privacy/page.tsx`).
- [x] Terms of Service updated with dedicated `Iron & Ink Systems LLC Customer Care` SMS section (`app/terms/page.tsx`).
- [x] Server-side consent persistence (`sms_consent`, `consent_version`, `consent_text`, timestamps) in Supabase (`app/api/lead/route.ts`).

### Pending Before Live SMS Sending
- [ ] **Deploy `dev` changes to production (`ironandinksystems.com`)** after review/approval so TCR/carrier reviewers see the updated Privacy Policy and Terms of Service on the live URLs.
- [ ] **Submit the `Customer Care` 10DLC campaign** in Bird Dashboard (`SMS > 10DLC > Campaigns > Create campaign`) and confirm vetting/subscription fees.
- [ ] **Configure `START`, `STOP`, and `HELP` keyword auto-replies** in Bird campaign / opt-out settings.
- [ ] **Link the US 10DLC sending number** to the campaign in Bird (`SMS > Senders`) and wait for both campaign status **Approved** and number link status **Active**.
- [ ] **Enable United States as a destination country** in Bird SMS settings (`Sending SMS` guide) before sending.
- [ ] **Configure n8n / webhook SMS gate** to check `sms_consent === true` (and suppression status) before dispatching any automated customer-care or missed-call follow-up SMS.
