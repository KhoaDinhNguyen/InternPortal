# Email setup (Resend)

How the Lalaforever Portal sends email, and how to set it up with [Resend](https://resend.com).
Written for whoever sets up the Supabase project and the domain's DNS.

| # | Email | Sent when | Sent by | Status |
| - | --- | --- | --- | --- |
| 1 | **Password reset** | Someone clicks "Forgot password?" on the login page | Supabase Auth, through Resend SMTP | Works once [part 2](#2-password-reset-emails-supabase-auth--resend-smtp) is done (no code needed) |
| 2 | **Welcome: intern** | An admin creates an Intern or Intern Leader account | The `admin-create-user` Edge Function, through the Resend API | Not built yet ([part 3](#3-welcome-and-form-emails-edge-functions--resend-api)) |
| 3 | **Welcome: NorthStar** | An admin creates a NorthStar account | The `admin-create-user` Edge Function, through the Resend API | Not built yet |
| 4 | **Award form to complete (congratulations)** | An admin sends an award form (Assign Forms) | A database webhook calling an Edge Function, through the Resend API | Not built yet |

Example emails for all four are in [part 4](#4-example-emails).

> **Secrets:** the Resend API key goes only into the Supabase dashboard (SMTP settings) and into
> Edge Function secrets. Never put it in `app/.env.local`, a `VITE_*` variable, or any file in git.

---

## 1. Resend account and domain

The portal sends from **`lalaforever.com`**. You need access to its DNS settings, or someone who
has it, to verify the domain in Resend. Mail sent "from" a Gmail address isn't allowed and would
land in spam anyway.

The records Resend asks for live on a `send.lalaforever.com` subdomain plus one DKIM record, so the
website and any existing `@lalaforever.com` mailboxes keep working as they are.

1. Sign up at [resend.com](https://resend.com). The free plan is 3,000 emails a month,
   100 a day and 1 domain (check [resend.com/pricing](https://resend.com/pricing): free plans change).
2. **Domains → Add domain** and enter `lalaforever.com`. Pick the region closest to most users.
3. Resend shows a few DNS records (an MX and a TXT for SPF on a `send` subdomain, and a TXT for
   DKIM). Add them **exactly as shown** at your DNS provider.
4. Also add a DMARC record if `lalaforever.com` has none (if one exists, keep it: never add a
   second). It improves delivery to Gmail and Outlook:

   | Type | Name | Value |
   | --- | --- | --- |
   | TXT | `_dmarc` | `v=DMARC1; p=none;` |

5. Click **Verify**. DNS can take from a few minutes to a few hours. Wait until the domain shows
   **Verified** before you go on.
6. **API Keys → Create API key.** Name it `supabase-lalaforever-portal`, permission
   **Sending access**, and limit it to `lalaforever.com`. Copy it once; Resend won't show it again.

Addresses used in this guide:

| What | Address |
| --- | --- |
| Sender | `Lalaforever Portal <no-reply@lalaforever.com>` (needs no mailbox) |
| Reply-to | `hello@lalaforever.com`: change it to a `@lalaforever.com` mailbox someone actually reads |
| Portal address | `https://<your-vercel-domain>` |

### 1.1 Testing before the domain is verified

Until `lalaforever.com` shows **Verified**, Resend only sends **from** `onboarding@resend.dev`
and only **to** the email you signed up to Resend with. That's enough to try the password reset
on your own account:

1. Do part 2.1 with Sender email `onboarding@resend.dev` (everything else the same).
2. Use a portal account whose email is your Resend sign-up email, and click "Forgot password?".
3. Once the domain is verified, change only the Sender email to `no-reply@lalaforever.com`.

Interns and NorthStar members get nothing until step 3.

---

## 2. Password reset emails (Supabase Auth + Resend SMTP)

Supabase's built-in sender only delivers to your own team's addresses, with very low limits. So
interns don't get the "Forgot password?" email until custom SMTP is set up.

### 2.1 Connect Resend

Either:

- **Resend's Supabase integration** (Resend dashboard → Integrations → Supabase). It creates a
  key and fills in the Supabase SMTP settings for you. Or:
- **By hand:** Supabase dashboard → **Authentication → Emails → SMTP Settings** → turn on
  **Enable custom SMTP**:

  | Field | Value |
  | --- | --- |
  | Sender email | `no-reply@lalaforever.com` |
  | Sender name | `Lalaforever Portal` |
  | Host | `smtp.resend.com` |
  | Port | `465` |
  | Username | `resend` |
  | Password | your Resend API key |

### 2.2 Limits and link lifetime

- **Authentication → Rate Limits:** with custom SMTP the email limit starts at about 30 an hour.
  That's plenty for resets. Raise it before you create a large group of accounts at once.
- **Email link lifetime** (Authentication → Sign In / Providers → Email → *Email OTP Expiration*,
  the name may move): the default is 1 hour. The welcome emails in part 3 reuse the same kind of
  link, so set it to **86400** (24 hours, the maximum) once those are built.
- Redirect URLs: `/reset-password` must already be listed for localhost and the Vercel domain
  (Authentication → URL Configuration). Otherwise the link opens the home page instead of the
  "Choose a new password" page.

### 2.3 Email template

**Authentication → Emails → Templates → Reset Password.** The subject and body are below.
`{{ .ConfirmationURL }}` and `{{ .Email }}` are filled in by Supabase.

Subject:

```text
Reset your Lalaforever Portal password
```

Body (HTML):

```html
<div style="font-family: Arial, Helvetica, sans-serif; max-width: 560px; color: #1f2937; line-height: 1.6;">
  <h2 style="color: #2B6CB0; margin-bottom: 4px;">Lalaforever Portal</h2>
  <p>Hi,</p>
  <p>We received a request to reset the password for <strong>{{ .Email }}</strong>.</p>
  <p>
    <a href="{{ .ConfirmationURL }}"
       style="display: inline-block; background: #2B6CB0; color: #ffffff; padding: 12px 22px;
              border-radius: 8px; text-decoration: none; font-weight: bold;">Choose a new password</a>
  </p>
  <p style="font-size: 13px; color: #6b7280;">
    The link works once and expires soon. If it has expired, click "Forgot password?" on the
    login page again.<br>
    If you didn't ask for this, you can ignore this email: your password stays the same.
  </p>
  <p>Lalaforever Portal</p>
</div>
```

### 2.4 Test

1. Open the portal → **Forgot password?** → enter a real account's email.
2. The email arrives from `Lalaforever Portal`, and the button opens `/reset-password`.
3. Save a new password and sign in with it.
4. Resend dashboard → **Emails** shows each send and whether it was delivered.

---

## 3. Welcome and form emails (Edge Functions + Resend API)

> **Not built yet.** This is the plan the code will follow. Ask for it to be implemented when the
> email wording below is approved.

### 3.1 How the welcome email works

The emails say *"use the link below to create your credentials"*. So instead of the admin typing a
temporary password and passing it on, the email carries a **set-your-password link**:

1. The admin fills in Create New User. A new **Full name** field is needed, because nothing knows
   the person's name until onboarding, and the email starts with *"Dear (Name)"*.
2. `admin-create-user` creates the account (as today), then asks Supabase Auth for a password-set
   link (`auth.admin.generateLink({ type: "recovery", ... })`) that opens `/reset-password`.
3. It sends the intern or NorthStar welcome email (part 4) through the Resend API, with that link.
4. The person sets a password. The existing trigger clears "must change password", and the portal
   continues with the profile part of onboarding.
5. If the link has expired (24 hours, see 2.2), they use **Forgot password?** with the same email.

Planned frontend changes: a Full name field on Create New User, the temporary password made
optional, and `/reset-password` saying "Set your password" for a new account instead of "Choose a
new password".

### 3.2 How the new-form email works

Award forms are sent by the `assign_form` database function. A **database webhook**
(Database → Webhooks) on `INSERT` into `form_assignments` calls a small `send-form-email` Edge
Function, which looks up the person and the form and sends email 4. The in-portal notice and
priority task keep working as they do now.

### 3.3 Secrets for the Edge Functions

Run these yourself, typing the real key. Don't paste the key into a chat or a file:

```bash
npx supabase secrets set RESEND_API_KEY=re_your_key_here
npx supabase secrets set EMAIL_FROM="Lalaforever Portal <no-reply@lalaforever.com>" EMAIL_REPLY_TO=hello@lalaforever.com
npx supabase secrets set PORTAL_URL=https://<your-vercel-domain>
```

Add `--remote` if the CLI says it is targeting the local stack. Check with `npx supabase secrets list`.

### 3.4 The Resend call (for reference)

```ts
const res = await fetch("https://api.resend.com/emails", {
  method: "POST",
  headers: { Authorization: `Bearer ${Deno.env.get("RESEND_API_KEY")}`, "Content-Type": "application/json" },
  body: JSON.stringify({
    from: Deno.env.get("EMAIL_FROM"),
    to: [email],
    reply_to: Deno.env.get("EMAIL_REPLY_TO"),
    subject,
    html, // the styled version
    text, // a plain-text copy: better delivery, and readable in any mail app
  }),
});
```

If the email fails, the account is still created. The admin sees "Account created, but the
welcome email could not be sent", and the person can use "Forgot password?".

For testing, send to `delivered@resend.dev` (always accepted) or `bounced@resend.dev` (always
bounces) instead of real people.

---

## 4. Example emails

Values in `{braces}` are filled in per person. Examples use made-up people.

| Placeholder | Comes from |
| --- | --- |
| `{name}` | The new Full name field on Create New User |
| `{program}` | The account's **title**, e.g. "Web Development & UX" |
| `{role phrase}` | The role: Intern → "Internship program", Intern Leader → "Internship program as an Intern Leader" |
| `{department}` | The NorthStar account's **department**, e.g. "2026 North Star Scholar" |
| `{email}` | The account's email (the one they sign in with) |
| `{link}` | The set-your-password link (expires after 24 hours) |
| `{award}` | The **award** value the admin filled in when sending the form (falls back to the form's name) |
| `{form name}`, `{form link}` | The form that was sent, and `{PORTAL_URL}/forms/{assignment id}` |

### 4.1 Welcome: intern (figure 1)

**Subject:** Welcome to Lalaforever, Jordan! Set up your portal account
**Preview text:** Your Web Development & UX Internship starts here.

> Dear Jordan,
>
> We're excited to officially welcome you to the Lalaforever team as part of our **Web Development
> & UX Internship program**!
>
> We were incredibly impressed by your background, ideas, and enthusiasm throughout the application
> and interview process, and we're looking forward to collaborating with you as we continue building
> meaningful student-focused initiatives and platform experiences.
>
> Please use the button below to create your credentials, complete your profile, and access your
> dashboard for the next steps, which are time-sensitive.
>
> **[ Set up my account ]**
>
> You'll sign in with **jordan.lee@example.com**. This link works for 24 hours. If it has expired,
> click "Forgot password?" on the Lalaforever Portal login page and enter the same email.
>
> We're truly excited to have you joining Lalaforever and can't wait to see what we can learn and
> build together!
>
> Best,
> Nikita John
> Lalaforever Inc.
>
> ---
> *You're receiving this because a Lalaforever admin created a Lalaforever Portal account for you.
> If you weren't expecting it, you can ignore this email.*

Intern Leader version of the first paragraph: *"…as an **Intern Leader** in our **Web Development
& UX Internship program**!"*

### 4.2 Welcome: NorthStar (figure 2)

**Subject:** Congratulations, Maya! You've been selected as our 2026 North Star Scholar
**Preview text:** Set up your Lalaforever Portal account for your next steps.

> Dear Maya,
>
> We are pleased to inform you that you have been selected as our **2026 North Star Scholar**!
> Congratulations on this achievement, and the many more that will surely come your way.
>
> This scholarship is awarded to individuals who show us not only their academic prowess and
> leadership qualities, but also their inspiring passion to stand out, putting their time, effort,
> and heart into everything they do, including our application's short answer prompts.
>
> Please use the button below to create your credentials, complete your profile, and access your
> North Star dashboard for the next steps, which are time-sensitive.
>
> **[ Set up my account ]**
>
> You'll sign in with **maya.r@example.com**. This link works for 24 hours. If it has expired,
> click "Forgot password?" on the Lalaforever Portal login page and enter the same email.
>
> We are so excited for you, about you, and that we get to support you and play a part in your
> educational journey and success. Once again, congratulations on this well-deserved win! Should you
> have any questions at all, please don't hesitate to schedule a call, or send us a message via the
> Lalaforever Portal.
>
> Warmly,
> Nikita John
> LF Founder & President

If the department is empty, the first line reads *"…selected as a **North Star Scholar**!"*

### 4.3 Award form to complete (congratulations)

Sent with every award form, so it reads as a congratulations first and a to-do second.

**Subject:** Congratulations, Maya! Your 2026 North Star Scholar award form is ready
**Preview text:** One last step to accept your award in the Lalaforever Portal.

> Dear Maya,
>
> Congratulations! We are delighted to let you know that your award form for the **2026 North
> Star Scholar** is ready in the Lalaforever Portal.
>
> This award celebrates the dedication, effort, and heart you bring to everything you do, and we
> are so proud to recognize you for it.
>
> To accept your award, please open the form below, fill in your details, and sign it. It's also
> listed as a priority task on your dashboard. The next steps are time-sensitive, so please
> complete it as soon as you can.
>
> **[ Complete my award form ]**
>
> Sign in with **maya.r@example.com** if you're asked to.
>
> Once again, congratulations on this well-deserved recognition! Should you have any questions at
> all, please don't hesitate to schedule a call, or send us a message via the Lalaforever Portal.
>
> Warmly,
> Nikita John
> LF Founder & President

Notes:

- `{award}` (here "2026 North Star Scholar") is the value the admin typed for the form's
  **award** variable when sending it. If the form has no such variable, use the form's name.
- Keep amounts and other private values out of the email. The person sees them in the form
  after signing in, and email can be forwarded or read on a shared device.
- If you later add the "Is this a scholarship form?" checkbox (part 5), a non-scholarship form
  can use a plainer version: *"You have a new form to complete: {form name}"*.

### 4.4 Password reset

See [2.3](#23-email-template). Subject: *Reset your Lalaforever Portal password*.

---

## 5. Suggestions on the content

- **Name:** both letters start with "Dear (Name)", but the portal doesn't know the name until
  onboarding. Add a Full name field to Create New User (part 3.1). Fall back to "Hi there," if
  it's empty.
- **Titles must read well in a sentence.** The intern email says "our {title} Internship program",
  so a title like "Web Development & UX" works but "Intern-2027" doesn't. The same goes for
  department in the NorthStar email ("selected as our {department}").
- **Say which email to sign in with** and **what to do if the link expires**. These are the two
  questions new users ask most.
- **Signatures:** figure 1 ends "Nikita John, Lalaforever Inc." and figure 2 "LF Founder &
  President, Nikita John". Pick one style for both. Figure 2 also needs a closing word ("Warmly,")
  now that "Making a Difference one Student at a Time," is removed.
- **Grammar fixes made in 4.2:** "show us, not only…" lost the stray comma, and "stand out-
  putting… do- including" became commas.
- **Reply-to:** send from `no-reply@` but set Reply-to to a mailbox someone reads, since figure 2
  invites questions.
- **Scholarship forms:** the form editor has **no scholarship checkbox** today. Every form is an
  "award form" that can go to interns or NorthStar members, so the welcome email is chosen by
  **role**. If you want scholarship-specific wording in the form email (e.g. "Your scholarship
  acceptance form is ready"), add an "Is this a scholarship form?" checkbox to the form
  template. It's a small change: one column, the editor, and the email.
- **Keep it plain:** a simple layout with one button and a plain-text copy gets through spam
  filters better than heavy images. Use the logo at most once, at the top.

---

## 6. Troubleshooting

| Problem | Check |
| --- | --- |
| No email arrives | Resend → Emails: was it sent? If not, Supabase → Authentication → Logs (SMTP errors), and that the domain is **Verified** |
| Lands in spam | SPF, DKIM and DMARC records all present; sender is on your verified domain; plain-text copy included |
| "Email rate limit exceeded" | Authentication → Rate Limits; Resend's 100/day free cap |
| Reset link opens the home page | `/reset-password` missing from Authentication → URL Configuration → Redirect URLs |
| "Link expired or invalid" | Link older than the OTP expiry, or already used: use "Forgot password?" again |
