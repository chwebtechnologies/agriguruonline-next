# GA4 Market Watchlist, charts and Add Product

## What the app measures

| Event | What it records |
| --- | --- |
| `market_view` | An exposure to the selected homepage tab, a standalone chart list, an individual chart section or an Add Product modal. Read `surface`, `market_tab`, `view_type`, `chart_mode` and `chart_section`. |
| `market_engagement` | Foreground visible seconds for one exposure slice. Sum `visible_seconds` across slices. `exposure_id` groups slices for the same exposure. |
| `market_action` | Tab switches, View All, disclaimer, card menus, chart open/close, remove prompt/outcome, freight fields and add outcome, inquiry, chart section and range changes, brush, specifications, price note, historical filters/search, alert actions and AI actions. Read `action_name`, `action_value` and, where applicable, `outcome`. |
| `add_product_click` | Add Product entry from a catalog/product button, the chart add button or the market ticker. Desktop users can also start by editing the inline form. |
| `add_product_gate` | Access gate shown, closed, login selected primary action selected or a request error before form open. `reason` on the shown event identifies login, verification, membership, limit or a request error where available. |
| `add_product_form_open` | Modal opened or first interaction with the desktop inline form. `entry_point` and `form_mode` identify the variant. |
| `add_product_field` | Field selected or cleared, with sequence number `field_index`, `field_name`, `field_source` (`manual` / `automatic`), `field_state`, and `option_id` when the catalog value has a supported ID format. |
| `add_product_ready` | Current selections satisfy the UI's requirements. Includes filled count, catalog IDs and whether destination port is required. |
| `add_product_submit` | An eligible save attempt with `submit_attempt`. Includes the submitted category, origin country, commodity, shipping container, incoterm, loading port and applicable destination port IDs. |
| `add_product_result` | Save success or failure returned by the app, with a fixed reason code and the success destination. A retry within the open form keeps the same journey ID. |
| `add_product_abandon` | An unfinished open form closes or its page exits. Includes fields filled, manually selected field count and readiness. A browser/process crash or network loss can prevent delivery of the exit event. Use submit-to-result and form-open-to-submit drop-offs for aggregate analysis. |
| `add_product_watchlist_arrive` | Product Price actually becomes visible after a successful add that scrolls or redirects to the homepage. Includes elapsed seconds from save success to arrival. |

`surface` values are `home_watchlist`, `product_charts`, `freight_charts`, `product_detail` and `product_catalog`. `market_tab` is `product_price` or `freight_rate`. `view_type` is `watchlist_tab`, `chart_list`, `chart_detail` or `add_product_form`. The individual freight chart opens inside the freight list. A directly navigable individual product chart uses `product_detail` and `chart_mode=page`. Chart sections include `overview`, `historical`, `alert_setups`, `ai_predict` and, for product, `specifications`.

Time counts while the surface overlaps the middle 70% of the viewport and the browser tab is visible and focused. It captures reading time while someone leaves the section in view. Switching sections, scrolling away, opening a tracked covering modal, changing tabs/windows or leaving the page pauses or flushes the timer. The app also sends a slice around every 15 seconds during longer visits. Homepage tab time pauses during chart and add modal activity. Use the view type filter before summing time because chart and form exposures answer different questions. `elapsed_seconds` measures wall-clock journey time and can include time away from the tab.

Each event carries the current `auth_state` (`guest` or `signed_in`). Signed-in accounts can be linked across devices through GA4 User-ID when the app has a supported internal ID. Guests use GA4's pseudonymous browser/device identity, so resetting cookies or changing devices can create a separate guest identity. A login gate is counted as a guest action when clicked by a guest. A later Add Product attempt has its own journey ID.

A successful catalog/modal add that redirects to the homepage, or a successful homepage add that scrolls to the section, starts a follow-up window. Once Product Price is actually visible, subsequent homepage watchlist and chart events in the same tab carry `journey_phase=after_add` and the save's `journey_id` for up to 30 minutes from success. A newer eligible save replaces that attribution. Standalone Product Charts adds currently leave users on the standalone page. They produce `destination=current_page` on success.

Detailed market and watchlist events require opting into analytics cookies in the footer. App event payloads use fixed action/field names and allowlisted catalog IDs. Search text, contact details, credentials, alert prices, raw API messages and private favorite IDs are excluded. `option_id` can be absent when a catalog identifier uses another format.

## Set up GA4

1. Follow the [GA4 stream setup in the README](../README.md#google-analytics-4). Use a staging property or stream for QA. Check that Enhanced measurement is off for the app's stream.
2. In **Admin → Data display → Custom definitions**, create **event-scoped dimensions** using the exact parameter names below. Reuse an existing `auth_state` definition if present.

   - Core reports use `auth_state`, `surface`, `market_tab`, `view_type`, `chart_mode`, `chart_section`, `action_name`, `action_value`, `outcome`, `reason`, `journey_phase` and `destination`.
   - Form analysis uses `entry_point`, `form_mode`, `field_name`, `field_source`, `field_state`, `pod_required` and `form_ready`.
   - Use DebugView or BigQuery for unique IDs and high-cardinality catalog IDs such as `journey_id`, `exposure_id`, `option_id` or `product_id`. Event-level parameters do not require registration for BigQuery export. [Custom definitions and cardinality](https://support.google.com/analytics/answer/14240153)
3. Create a custom metric called **Market visible seconds**, event parameter `visible_seconds`, unit **Seconds**. For form diagnostics, optionally add **Journey elapsed seconds** (`elapsed_seconds`, Seconds), **Fields filled** (`fields_filled`, Standard) and **Manual fields** (`fields_manual`, Standard). Custom definitions can take 24–48 hours to become usable after creation and data collection. [Create custom metrics](https://support.google.com/analytics/answer/14239619)
4. If you report a successful add as a key event, create a GA4 derived event named `watchlist_product_added` with both conditions `event_name = add_product_result` and `outcome = success`, then mark the derived event as a key event. A submit, an access gate and a failed request remain separate stages.

## Build the reports

| Question | GA4 setup |
| --- | --- |
| Which homepage tab gets more time? | **Explore → Free form**. Filter `surface=home_watchlist`, `view_type=watchlist_tab` and `event_name=market_engagement`. Rows `market_tab`, columns `auth_state`, values **Market visible seconds** and **Total users**. Divide seconds by total users for average per measured user. For average per exposure, divide total seconds by `market_view` event count for the matching surface, view type and tab in a second tab, or group by `exposure_id` in BigQuery. |
| Which chart pages and sections get the most attention? | Use `surface`, `chart_mode`, `chart_section` and **Page path** with `view_type=chart_detail`. Use `view_type=chart_list` for standalone page lists and `view_type=add_product_form` for modal dwell. |
| What do visitors do? | Filter to `market_action`. Use rows `action_name`, `action_value`, `outcome`, then break down by `market_tab`, `auth_state` or device category. Some events represent intent and some carry a result, so use the outcome filter when counting confirmed operations. |
| Where does Add Product drop off? | **Explore → Funnel exploration**. Use indirectly followed steps `add_product_click` → `add_product_form_open` → `add_product_ready` → `add_product_submit` → `add_product_result` with `outcome=success` → `add_product_watchlist_arrive`. Use an open funnel, or a second closed funnel starting at form open, to include desktop inline starts. For the final arrival step, filter the preceding success to `destination=home_watchlist`. Use a separate guest gate funnel ending in `add_product_gate` with `action_name=login` or an eventual GA4 `login`. |
| Which fields create friction? | Filter to `add_product_field`. Rows `field_name`, columns `field_source` or `field_state`. Compare clears, manual selection and automatic selection by form mode. Compare the `add_product_abandon` metrics for partial forms. |
| What happens after adding? | Filter `journey_phase=after_add`. Use `market_engagement` and the seconds metric for time, then `market_action` and event count for the actions taken. Use the same conditions in a comparison for guest and signed-in traffic where applicable. |

GA4's funnel counts users through ordered steps. One user can have multiple attempts. Use the BigQuery export and `journey_id` for attempt-level conversion, field order, retries, exact follow-up actions and time per attempt. [Free-form explorations](https://support.google.com/analytics/answer/9327972) · [Funnel explorations](https://support.google.com/analytics/answer/9327974) · [BigQuery export schema](https://support.google.com/analytics/answer/7029846)

For an individual QA journey, copy its `journey_id` from DebugView. In BigQuery, use the relevant daily table or wildcard date range. Replace the project, property ID, dates and journey ID.

```sql
SELECT
  TIMESTAMP_MICROS(event_timestamp) AS collected_at,
  event_name,
  user_id,
  user_pseudo_id,
  ARRAY(
    SELECT AS STRUCT key, value
    FROM UNNEST(event_params)
    WHERE key IN (
      'auth_state', 'surface', 'market_tab', 'chart_section', 'view_type',
      'entry_point', 'form_mode', 'field_name', 'field_source', 'field_state',
      'option_id', 'product_id', 'outcome', 'reason', 'action_name', 'action_value',
      'field_index', 'submit_attempt',
      'destination', 'journey_phase', 'visible_seconds', 'elapsed_seconds', 'exposure_id'
    )
  ) AS details
FROM `YOUR_PROJECT.analytics_PROPERTY_ID.events_*`
WHERE _TABLE_SUFFIX BETWEEN 'YYYYMMDD' AND 'YYYYMMDD'
  AND EXISTS (
    SELECT 1
    FROM UNNEST(event_params)
    WHERE key = 'journey_id' AND value.string_value = 'PASTE_JOURNEY_ID'
  )
ORDER BY event_timestamp, batch_page_id, batch_ordering_id, batch_event_index;
```

For fleet-wide reporting, count distinct successful `journey_id` values and distinct arrivals. For post-add Watchlist dwell, sum `visible_seconds` on `market_engagement` with `journey_phase=after_add` and `view_type=watchlist_tab` for each journey. Include `chart_detail` in a separate measure when comparing time spent drilling into charts.

## QA scenarios

Connect the staging URL in **Tag Assistant** and open **GA4 Admin → DebugView**. Keep the site tab focused during each timed step and open DebugView in another window or return to it afterward. Open events to inspect their parameters. On the browser Network panel, enable Preserve log and filter by `collect` to check delivery. Where indicated, use a test account with Watchlist access and saved product/freight rows. [Monitor events in DebugView](https://support.google.com/analytics/answer/7201382)

| Scenario | Steps and expected result |
| --- | --- |
| Consent denied | Use a fresh profile. Visit home, switch tabs and open a chart before choosing. Decline optional cookies and repeat. App GA4 events and Google tag traffic should be absent. |
| Guest tab exposure | Accept as guest. Stay above the fold so the Watchlist is offscreen, then scroll to it. Expect a Product Price `market_view`. Wait roughly 6 seconds, switch to Freight, wait roughly 4 seconds and scroll away. Expect `tab_select` and separate ~6s and ~4s sums with `auth_state=guest`. |
| Background and long sessions | Keep a tab in view for 20 seconds, switch browser tabs for 10 seconds, return for 3 seconds, then scroll away. Expect a periodic slice and an exit slice, totaling around 23 visible seconds, plus ordinary human interaction time. |
| Home cards and View All | Open a product or freight chart from a card. Close the overlay with the button or Escape. Check `chart_select`, chart detail view/time, and `chart_close`. Confirm that homepage timing pauses while the overlay is open. On desktop, use **View All** with over four rows to verify the destination list view and `view_all` action. |
| Standalone lists | Open `/en/product-charts` and `/en/freight-charts` directly. Check `chart_list` and the correct surface/tab. Try freight field changes, add/remove and a test inquiry when available. Check action and confirmed results where instrumented. |
| Chart details | Open a product chart overlay and a direct `/en/product-charts/<id>` route. Open a freight chart overlay. Switch Overview, Historical, Alert Setups, AI Predict and product Specifications where present. Change range, move the brush, open a price note, filter history, and type then clear a search. Verify section views, section timing, action values and `chart_mode`. Check that search text and entered alert values are absent from GA4 payloads. |
| Guest Add Product | In a fresh guest session with consent, click the catalog Add Product button and the chart Add Product modal button. If access is blocked, expect click and `add_product_gate` with `reason=login_required`. Test closing and selecting Log In. A gate produces no successful add. |
| Signed-in modal add | As an eligible user, start from a catalog product outside home. Change dropdowns, try a flow with automatic selections, and complete a save. Check click → open → field events → ready → submit → result. Confirm `outcome=success`, actual homepage Product Price exposure and one arrival. Verify that a subsequent tab change or chart open and its time carry the same `journey_id` and `journey_phase=after_add`. |
| Inline and mobile forms | On desktop, start by changing fields in the inline home form. On a narrow screen, open the mobile form with Add Product and try the market ticker entry if available. Test FOB and CIF/CNF with an eligible test commodity. Confirm automatic vs. manual choices, `pod_required`, and presence of the destination port only when applicable on submit. |
| Retry, close and standalone success | Close a partially completed form to inspect `add_product_abandon`. Use a test account or staging response that triggers a known failure, then retry while the form remains open. Expect failure, no arrival from that failure, and the same journey ID for the retry. A successful standalone Product Charts add should show `destination=current_page`. |
| Sign-in, sign-out and revocation | In the same consenting browser, verify guest → signed-in → guest on new events. Check the User-ID assignment/reset with Tag Assistant or the tag commands. Revoke consent after an add, navigate and verify tracking stops. Reaccept and verify that the old post-add journey is gone. Repeat the consent switch with a second tab. |
