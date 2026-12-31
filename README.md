# Proposal Generator

**Built by:** Thecapstone Mogbolu
**For:** Teams, founders and entrepreneurs

## Why we built it

I built this system to generate proposals for teams who reach out to clients often. As a team lead or founder, you or any member of your staff can generate polished proposals at any time for any client, whether a potential client you've not yet had a discovery call with or a returning one. Each proposal follows a standard template without feeling generic: the system takes your input, understands it, and tailors it to your client.

## What to expect

Pass in what you know about the client and how you intend to work with them, and the system does the rest. If a past proposal performed well, you can upload it and use it as a template. After generation you can edit or revise any section, and once you approve it, the proposal can be sent to the client.

## How supporting documents are used

| What you supply | What to expect |
|---|---|
| A call transcript or call notes | Details are used to enrich the client's requirements. **The form takes priority**, because a transcript may be inaccurate due to accents or pace. Disagreements are flagged for you to check. |
| A preferred template or previous proposal | Its structure and tone shape the new proposal. Old client names, prices, dates and project details are left out. |
| Other supporting documents | They are read and shown under **What we understood**, but do not yet change the proposal text. |
| No documents | The proposal is written from the form alone, using a standard outline. |

Files that can be read: PDF, DOCX, XLSX, CSV, TXT and MD. A scanned PDF has no readable text.

## Handling errors

The dashboard tells you when something goes wrong.

| What you see | What to do |
|---|---|
| A file was skipped, could not be opened or had no text | Check the file type and password protection, then submit again with a readable copy. |
| Changes requested | Required details are missing or invalid, or an important file could not be read. Submit a corrected proposal. |
| Generation or revision failed | Press **Try again**. |
| Processing is delayed | Your work is saved, so don't submit it again. Press **Check the workflow**, or contact support. |
| Sending failed or is uncertain | Check your sent folder before sending again. |

## Set up and deploy

1. **Database:** in the Supabase SQL editor, run these files from `supabase/` in order: `setup.sql`, `validation.sql`, `generation.sql`, `company.sql`.
2. **Schema:** in Supabase, open **Project Settings → Data API → Exposed schemas** and add `Koya-Proposals`.
3. **Variables:** copy `.env.example` to `.env.local` and fill it in. Use the `sb_secret_…` key, and never put `NEXT_PUBLIC_` in front of it.
4. **Run locally:**

   ```
   npm install
   npm run dev
   ```

   Then open http://localhost:3001.

5. **Deploy to Vercel:**

   ```
   npx vercel login
   npx vercel link
   ```

   Add the same variables under **Settings → Environment Variables**, including a long random `APP_PASSWORD`, then run:

   ```
   npx vercel --prod
   ```

When the browser asks you to sign in, type any username and the shared password. You can keep a copy of the password in Supabase Vault; the dashboard itself reads it from Vercel.

## Connect the n8n workflow

The workflow is in [n8n/Proposal-generator.json](n8n/Proposal-generator.json).

1. **Import** it: in n8n, create a workflow, then choose **⋯ → Import from file**.
2. **Replace** `YOUR-PROJECT` with your Supabase project reference in every HTTP node, and `you@example.com` in **Email Job Failure**.
3. **Create two Header Auth credentials** (Generic Credential Type → Header Auth):

   | Used by | Name | Value |
   |---|---|---|
   | Every HTTP node | `apikey` | your Supabase secret key |
   | Both Webhook nodes | `x-webhook-secret` | a long random string you choose (not the Supabase key) |

4. **Check the HTTP headers.** The first one looks like this:
   - Method and URL: `POST https://YOUR-PROJECT.supabase.co/rest/v1/rpc/claim_proposal`
   - Header: `Content-Profile` = `Koya-Proposals` (reads use `Accept-Profile` with the same value)
5. **Add your Anthropic and Gmail credentials** to the AI model and email nodes.
6. **Activate** the workflow and copy both webhook production URLs.
7. **In Supabase, open Database → Webhooks** and create two `POST` webhooks, each with the `x-webhook-secret` header:

   | Table (schema `Koya-Proposals`) | Events | n8n node |
   |---|---|---|
   | `proposals` | Insert, Update | **Webhook** |
   | `jobs` | Insert | **Jobs Webhook** |

8. **Test:** submit a proposal with your own email as the client. It should appear under **Review**.

The schedules in the workflow pick up anything a webhook misses.
