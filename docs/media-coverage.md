# Founder media coverage

### Set up the private Google Sheet

1. Use the existing **Media Coverage** tab in your team's private Google Sheet. For a new Sheet, add `URL` and `Published` as column headers. You can also add `Founder`, `Title`, `Publisher`, `Date`, `Type`, `Orientation`, `Thumbnail URL`, `Description`, and `Sequence`. Add checkboxes to the `Published` column. Keep general access **Restricted** and share the Sheet with your team's editors.
2. In the Google Cloud project you want to use, enable the **Google Sheets API**. Go to **IAM & Admin → Service Accounts**, create a service account, then add a **JSON** key under **Keys**. You can leave the project-role selection blank. [Google service account setup](https://developers.google.com/workspace/guides/create-credentials#service-account)
3. Share the Sheet with the JSON key's `client_email` as a **Viewer**. Copy the spreadsheet ID from the part between `/d/` and `/edit` in the Sheet URL.
4. In local development, add the variables below to `.env.local` and restart the dev server. Copy `client_email` and `private_key` from the JSON. The app accepts real line breaks or literal `\n` in the key.

   ```dotenv
   MEDIA_COVERAGE_SHEET_ID="spreadsheet-id"
   MEDIA_COVERAGE_SHEET_TAB="Media Coverage"
   MEDIA_COVERAGE_GOOGLE_CLIENT_EMAIL="service-account@project.iam.gserviceaccount.com"
   MEDIA_COVERAGE_GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   ```

   In production, keep the Sheet ID and tab in the runtime environment. Encode the original service account JSON as a single line with `openssl base64 -A -in /secure/path/service-account.json` and store the result as the server secret `MEDIA_COVERAGE_GOOGLE_CREDENTIALS_BASE64`. It takes precedence over the separate email and key variables. Base64 is reversible, so keep the encoded value and the JSON file out of the repository and chat. The running app only needs the environment variable. Restart the production app after updating its environment.

5. Open `/en/media-coverage` and verify the published entries. Add a test row with a new HTTPS article URL, set a title, and check **Published**. After the 5-second server cache becomes stale, the next request starts a background refresh. Reload again after that refresh to see the new card. Uncheck it and verify that it disappears after the same refresh cycle. Deploying the integration is a one-time step. Content changes use the Sheet directly.

### Publish a coverage item

Add one row per item. Paste the full HTTPS link as plain text in `URL`. Fill in `Title`, `Publisher`, `Date` and other fields as available. Set `Orientation` to `landscape` or `portrait` to control the card shape. `Sequence` gives higher numbers priority within each grid. Rows without a sequence are ordered by date below sequenced entries. Check `Published` when the row is ready. The `Founder` column is available for team reference.

YouTube links use the video thumbnail. Other links use the publisher's Open Graph or X card preview. Add a direct public HTTPS image link in `Thumbnail URL` to give it priority over automatic previews. Cards use a newspaper or play icon when no image is available. Thumbnails load separately from the page and successful previews are cached as WebP images.

If Google is temporarily unavailable, the last cached Sheet snapshot stays visible when available. The page shows a temporary unavailable message if the Sheet is unconfigured or a first read fails.
