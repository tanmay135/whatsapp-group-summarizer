# Google Sheets Service Account Setup

Step-by-step guide to create a Google service account and connect it to your spreadsheet.

## 1. Create a Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Click the project dropdown at the top and select **New Project**
3. Name it something like `whatsapp-summarizer` and click **Create**
4. Make sure the new project is selected in the dropdown

## 2. Enable the Google Sheets API

1. In the Cloud Console, go to **APIs & Services > Library**
2. Search for **Google Sheets API**
3. Click on it and press **Enable**

## 3. Create a Service Account

1. Go to **APIs & Services > Credentials**
2. Click **+ CREATE CREDENTIALS > Service account**
3. Give it a name (e.g., `sheets-writer`) and click **Create and Continue**
4. For the role, select **Editor** (or skip — it doesn't need project-level roles)
5. Click **Done**

## 4. Download the Credentials JSON

1. In the **Credentials** page, find your new service account under **Service Accounts**
2. Click on it to open the details
3. Go to the **Keys** tab
4. Click **Add Key > Create new key**
5. Choose **JSON** and click **Create**
6. A `.json` file will download — this is your credentials file
7. Move it to your project directory and rename it to `google-credentials.json`:
   ```bash
   mv ~/Downloads/your-project-xxxxx.json ./google-credentials.json
   ```

## 5. Create the Google Sheet

1. Go to [Google Sheets](https://sheets.google.com/) and create a new spreadsheet
2. Name it whatever you like (e.g., "WhatsApp Summaries")
3. Copy the **Sheet ID** from the URL:
   ```
   https://docs.google.com/spreadsheets/d/THIS_IS_THE_SHEET_ID/edit
   ```
4. Paste this ID into your `.env` file as `GOOGLE_SHEET_ID`

## 6. Share the Sheet with the Service Account

1. Open the credentials JSON file and find the `client_email` field — it looks like:
   ```
   sheets-writer@your-project.iam.gserviceaccount.com
   ```
2. In your Google Sheet, click **Share**
3. Paste the service account email
4. Set permission to **Editor**
5. Uncheck "Notify people" and click **Share**

## 7. Configure Your `.env`

```env
GOOGLE_SHEET_ID=your_sheet_id_from_step_5
GOOGLE_CREDENTIALS_PATH=./google-credentials.json
```

## Troubleshooting

| Problem | Solution |
|---------|----------|
| `PERMISSION_DENIED` | Make sure you shared the sheet with the service account email as Editor |
| `NOT_FOUND` | Double-check the Sheet ID in your `.env` |
| `invalid_grant` | Re-download the credentials JSON — the key may have expired |
| Sheets API not enabled | Go to APIs & Services > Library and enable Google Sheets API |

## Security Notes

- **Never commit** `google-credentials.json` to git (it's in `.gitignore`)
- The service account only has access to sheets explicitly shared with it
- You can revoke access anytime by removing the service account from the sheet's sharing settings
- Rotate keys periodically via the Cloud Console
