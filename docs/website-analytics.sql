-- BigQuery Standard SQL. Run in asia-south2 and set the dates for your report.
DECLARE last_report_day DATE DEFAULT DATE_SUB(CURRENT_DATE('Asia/Kolkata'), INTERVAL 4 DAY);
DECLARE first_report_day DATE DEFAULT DATE_SUB(last_report_day, INTERVAL 27 DAY);
DECLARE first_cohort_day DATE DEFAULT LEAST(first_report_day, DATE_SUB(last_report_day, INTERVAL 89 DAY));
DECLARE first_export_day DATE;
DECLARE first_history_day DATE DEFAULT DATE_SUB(first_cohort_day, INTERVAL 365 DAY);

-- Check coverage before interpreting any result. Missing tables are not zero-traffic days.
CREATE TEMP TABLE daily_exports AS
SELECT PARSE_DATE('%Y%m%d', SUBSTR(table_name, 8)) AS day
FROM `agriguru-online-acd8d.analytics_475059563.INFORMATION_SCHEMA.TABLES`
WHERE REGEXP_CONTAINS(table_name, r'^events_[0-9]{8}$');

SET first_export_day = (SELECT MIN(day) FROM daily_exports);

SELECT first_export_day, first_report_day, last_report_day, first_cohort_day,
  ARRAY(SELECT day FROM UNNEST(GENERATE_DATE_ARRAY(first_report_day, last_report_day)) AS day
    WHERE day NOT IN (SELECT day FROM daily_exports) ORDER BY day) AS missing_export_days,
  ARRAY(SELECT day FROM UNNEST(GENERATE_DATE_ARRAY(first_cohort_day, last_report_day)) AS day
    WHERE day NOT IN (SELECT day FROM daily_exports) ORDER BY day) AS missing_cohort_export_days;

CREATE TEMP TABLE all_web_events AS
SELECT
  PARSE_DATE('%Y%m%d', event_date) AS day,
  event_timestamp,
  event_name,
  user_id,
  user_pseudo_id,
  privacy_info.analytics_storage AS analytics_storage,
  device.category AS device_category,
  geo.country AS country,
  COALESCE(session_traffic_source_last_click.cross_channel_campaign.source,
    session_traffic_source_last_click.manual_campaign.source) AS acquisition_source,
  COALESCE(session_traffic_source_last_click.cross_channel_campaign.medium,
    session_traffic_source_last_click.manual_campaign.medium) AS acquisition_medium,
  COALESCE(session_traffic_source_last_click.cross_channel_campaign.campaign_name,
    session_traffic_source_last_click.manual_campaign.campaign_name) AS acquisition_campaign,
  (SELECT value.int_value FROM UNNEST(event_params) WHERE key = 'ga_session_id') AS session_id,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'auth_state') AS auth_state,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'ag_page_view_id') AS view_id,
  REGEXP_EXTRACT((SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_location'),
    r'^https?://[^?#]+(?:\?page=[0-9]+)?') AS page_url,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_title') AS page_name,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_group') AS page_group,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'site_language') AS site_language,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'site_section') AS section,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'ui_action') AS action,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'ui_kind') AS interaction_kind,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'ui_target') AS action_target,
  (SELECT value.int_value FROM UNNEST(event_params) WHERE key = 'target_listing_page') AS target_listing_page,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'result') AS result,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'outcome') AS outcome,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'journey_id') AS journey_id,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'product_id') AS product_id,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'product_name') AS product_name,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'surface') AS surface,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'destination') AS destination,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'lead_source') AS lead_source,
  (SELECT COALESCE(value.double_value, value.int_value, value.float_value)
     FROM UNNEST(event_params) WHERE key = 'active_seconds') AS active_seconds
FROM `agriguru-online-acd8d.analytics_475059563.events_*`
WHERE _TABLE_SUFFIX BETWEEN FORMAT_DATE('%Y%m%d', first_history_day)
    AND FORMAT_DATE('%Y%m%d', last_report_day)
  AND stream_id = '11370037055'
  AND LOWER(NET.HOST((SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'page_location')))
    IN ('agriguruonline.com', 'www.agriguruonline.com')
  AND (
    event_name IN ('page_view', 'login', 'sign_up')
    OR (
      _TABLE_SUFFIX >= FORMAT_DATE('%Y%m%d', first_report_day)
      AND event_name IN ('site_engagement', 'ui_interaction', 'feature_result', 'generate_lead', 'add_product_result')
    )
  );

-- Client audience for the selected period. A browser that opens multiple pages counts once.
SELECT
  COUNT(*) AS page_views,
  COUNTIF(analytics_storage = 'Yes' AND user_pseudo_id IS NOT NULL) AS page_views_with_cookie_enabled_browser,
  COUNT(DISTINCT IF(analytics_storage = 'Yes', user_pseudo_id, NULL)) AS unique_cookie_enabled_browsers
FROM all_web_events
WHERE event_name = 'page_view' AND day BETWEEN first_report_day AND last_report_day;

CREATE TEMP TABLE web_events AS
SELECT * FROM all_web_events WHERE user_pseudo_id IS NOT NULL;

-- Traffic coverage by auth state. Keep earlier unclassified visits visible for reconciliation.
WITH browser_sessions AS (
  SELECT user_pseudo_id, session_id, MIN(event_timestamp) AS first_event_at
  FROM web_events
  WHERE event_name = 'page_view' AND session_id IS NOT NULL
  GROUP BY 1, 2
), ranked_sessions AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY user_pseudo_id ORDER BY first_event_at, session_id) AS visit_number
  FROM browser_sessions
)
SELECT
  CASE WHEN p.auth_state IN ('guest', 'signed_in') THEN p.auth_state ELSE 'Unknown auth state' END AS auth_state,
  COUNT(*) AS page_views,
  COUNT(DISTINCT p.user_pseudo_id) AS measured_browsers,
  COUNT(DISTINCT IF(s.visit_number > 1, p.user_pseudo_id, NULL)) AS returning_measured_browsers,
  COUNT(DISTINCT IF(p.auth_state = 'signed_in', p.user_id, NULL)) AS signed_in_accounts
FROM web_events AS p
LEFT JOIN ranked_sessions AS s USING (user_pseudo_id, session_id)
WHERE p.event_name = 'page_view' AND p.day BETWEEN first_report_day AND last_report_day
GROUP BY 1
ORDER BY 1;

-- Confirmed watchlist adds by catalog product. Repeated events for one journey count once.
WITH successful_adds AS (
  SELECT * FROM web_events
  WHERE event_name = 'add_product_result' AND outcome = 'success' AND journey_id IS NOT NULL
    AND day BETWEEN first_report_day AND last_report_day
  QUALIFY ROW_NUMBER() OVER (PARTITION BY journey_id ORDER BY event_timestamp) = 1
), product_names AS (
  SELECT product_id,
    ARRAY_AGG(product_name ORDER BY IF(site_language = 'en', 0, 1), event_timestamp DESC, product_name LIMIT 1)[OFFSET(0)] AS product_name
  FROM successful_adds WHERE product_id IS NOT NULL AND product_name IS NOT NULL
  GROUP BY 1
)
SELECT
  DATE_TRUNC(adds.day, WEEK(MONDAY)) AS week_start, adds.product_id,
  COALESCE(names.product_name, IF(adds.product_id IS NULL, adds.product_name, NULL), 'Catalog name unavailable') AS product_name,
  adds.surface AS entry_surface, adds.destination, adds.country AS visitor_country, adds.device_category,
  COUNT(*) AS successful_adds, COUNT(DISTINCT adds.user_id) AS accounts,
  COUNT(DISTINCT adds.user_pseudo_id) AS measured_browsers
FROM successful_adds AS adds
LEFT JOIN product_names AS names USING (product_id)
GROUP BY 1, 2, 3, 4, 5, 6, 7
ORDER BY week_start DESC, successful_adds DESC, product_name;

-- One visit row per account, browser, and GA session. A return can be on another device.
WITH signed_in_sessions AS (
  SELECT
    user_id,
    user_pseudo_id,
    session_id,
    LOGICAL_OR(day BETWEEN first_report_day AND last_report_day) AS seen_in_report
  FROM web_events
  WHERE auth_state = 'signed_in'
    AND user_id IS NOT NULL
    AND session_id IS NOT NULL
  GROUP BY user_id, user_pseudo_id, session_id
),
account_sessions AS (
  SELECT *,
    ROW_NUMBER() OVER (
      PARTITION BY user_id ORDER BY session_id, user_pseudo_id
    ) AS visit_number
  FROM signed_in_sessions
)
SELECT
  COUNT(DISTINCT IF(seen_in_report, user_id, NULL)) AS signed_in_accounts,
  COUNT(DISTINCT IF(seen_in_report AND visit_number > 1, user_id, NULL)) AS returning_signed_in_accounts
FROM account_sessions;

-- Conversion uses the same browser and session, after the first measured guest view.
WITH guest_sessions AS (
  SELECT user_pseudo_id, session_id, MIN(event_timestamp) AS first_guest_view
  FROM web_events
  WHERE day BETWEEN first_report_day AND last_report_day
    AND event_name = 'page_view'
    AND auth_state = 'guest'
    AND session_id IS NOT NULL
  GROUP BY user_pseudo_id, session_id
),
guest_browsers AS (
  SELECT
    guests.user_pseudo_id,
    COUNTIF(events.event_name = 'login') > 0 AS logged_in,
    COUNTIF(events.event_name = 'sign_up') > 0 AS signed_up,
    COUNTIF(events.auth_state = 'signed_in') > 0 AS used_signed_in
  FROM guest_sessions AS guests
  LEFT JOIN web_events AS events
    ON events.user_pseudo_id = guests.user_pseudo_id
    AND events.session_id = guests.session_id
    AND events.event_timestamp >= guests.first_guest_view
  GROUP BY guests.user_pseudo_id
)
SELECT
  COUNT(*) AS guest_browsers,
  COUNTIF(NOT used_signed_in) AS browsers_guest_only_in_observed_guest_sessions,
  COUNTIF(logged_in) AS guest_browsers_that_logged_in,
  COUNTIF(signed_up) AS guest_browsers_that_registered
FROM guest_browsers;

-- Weekly traction. The boundary weeks may be partial. Leads are submissions, not unique sales prospects.
SELECT DATE_TRUNC(day, WEEK(MONDAY)) AS week_start,
  COUNT(DISTINCT IF(event_name = 'page_view', user_pseudo_id, NULL)) AS measured_browsers,
  COUNT(DISTINCT IF(event_name = 'page_view' AND session_id IS NOT NULL,
    CONCAT(user_pseudo_id, ':', CAST(session_id AS STRING)), NULL)) AS measured_sessions,
  COUNT(DISTINCT IF(auth_state = 'signed_in', user_id, NULL)) AS measured_signed_in_accounts,
  COUNT(DISTINCT IF(event_name = 'sign_up', user_id, NULL)) AS measured_new_accounts_with_id,
  COUNTIF(event_name = 'generate_lead' AND lead_source = 'contact_submit') AS contact_lead_events,
  COUNTIF(event_name = 'generate_lead' AND lead_source = 'inquiry_submit') AS inquiry_lead_events,
  COUNT(DISTINCT IF(event_name = 'add_product_result' AND outcome = 'success', journey_id, NULL)) AS successful_watchlist_journeys,
  COUNTIF(event_name = 'feature_result' AND action = 'smart_docs_submit_confirmation' AND result = 'success') AS smart_docs_confirmation_submissions,
  COUNTIF(event_name = 'feature_result' AND action = 'smart_docs_submit_contract' AND result = 'success') AS smart_docs_contract_submissions,
  COUNTIF(event_name = 'feature_result' AND action = 'trial_activation' AND result = 'success') AS trial_activation_events,
  COUNTIF(event_name = 'feature_result' AND action = 'paid_membership_activation' AND result = 'success') AS confirmed_paid_activation_events
FROM web_events
WHERE day BETWEEN first_report_day AND last_report_day
GROUP BY 1
ORDER BY 1;

-- Signup cohorts for consented accounts with an ID. Compare cohorts only after the full return window matures.
WITH observed_signups AS (
  SELECT user_id, MIN(day) AS signup_day
  FROM web_events
  WHERE event_name = 'sign_up' AND user_id IS NOT NULL
  GROUP BY user_id
), account_returns AS (
  SELECT signups.user_id, signup_day,
    COUNTIF(DATE_DIFF(events.day, signup_day, DAY) BETWEEN 7 AND 13) > 0 AS returned_days_7_to_13,
    COUNTIF(DATE_DIFF(events.day, signup_day, DAY) BETWEEN 30 AND 36) > 0 AS returned_days_30_to_36
  FROM observed_signups AS signups
  LEFT JOIN web_events AS events ON events.user_id = signups.user_id
    AND events.auth_state = 'signed_in'
    AND events.event_name IN ('page_view', 'login')
    AND events.day BETWEEN DATE_ADD(signup_day, INTERVAL 7 DAY) AND DATE_ADD(signup_day, INTERVAL 36 DAY)
  WHERE signup_day BETWEEN first_cohort_day AND last_report_day
  GROUP BY 1, 2
)
SELECT DATE_TRUNC(signup_day, WEEK(MONDAY)) AS signup_week, COUNT(*) AS measured_signups,
  COUNTIF(DATE_ADD(signup_day, INTERVAL 13 DAY) <= last_report_day) AS eligible_days_7_to_13,
  COUNTIF(DATE_ADD(signup_day, INTERVAL 13 DAY) <= last_report_day AND returned_days_7_to_13) AS returns_days_7_to_13,
  COUNTIF(DATE_ADD(signup_day, INTERVAL 36 DAY) <= last_report_day) AS eligible_days_30_to_36,
  COUNTIF(DATE_ADD(signup_day, INTERVAL 36 DAY) <= last_report_day AND returned_days_30_to_36) AS returns_days_30_to_36
FROM account_returns
GROUP BY 1
ORDER BY 1;

-- A view ID joins all foreground samples to one page view. Deduplicate the
-- denominator before joining so multiple time samples never inflate it.
CREATE TEMP TABLE report_views AS
SELECT
  user_pseudo_id,
  view_id,
  ARRAY_AGG(STRUCT(day, page_url, page_name, page_group, site_language, auth_state,
    device_category, country, acquisition_source, acquisition_medium, session_id, event_timestamp)
    ORDER BY event_timestamp LIMIT 1)[OFFSET(0)] AS page_view_context
FROM web_events
WHERE day BETWEEN first_report_day AND last_report_day
  AND event_name = 'page_view' AND view_id IS NOT NULL
GROUP BY user_pseudo_id, view_id;

-- Pick a readable title per URL. Prefer current labelled page views when titles changed.
CREATE TEMP TABLE page_labels AS
SELECT page_url, ARRAY_AGG(TRIM(page_name) ORDER BY (view_id IS NOT NULL) DESC, event_timestamp DESC, page_name LIMIT 1)[OFFSET(0)] AS page_name
FROM web_events
WHERE day BETWEEN first_report_day AND last_report_day AND event_name = 'page_view'
  AND NULLIF(TRIM(page_name), '') IS NOT NULL AND NOT REGEXP_CONTAINS(TRIM(page_name), r'^(?:/|https?://)')
GROUP BY page_url;

-- Page views across current and older tracking, including views that lack a timing ID.
SELECT
  COALESCE(labels.page_name,
    IF(REGEXP_CONTAINS(views.page_url, r'^https?://[^/]+/(?:en|ar|fr|zh)?/?$'), 'Homepage', NULL),
    INITCAP(REPLACE(REGEXP_EXTRACT(REGEXP_REPLACE(views.page_url, r'^https?://[^/]+', ''), r'/([^/?]+)/*(?:\?page=[0-9]+)?$'), '-', ' ')),
    'Page name unavailable') AS page_name,
  views.page_url, COUNT(*) AS page_views,
  COUNT(DISTINCT user_pseudo_id) AS measured_browsers,
  COUNTIF(view_id IS NOT NULL) AS views_eligible_for_timing
FROM web_events AS views LEFT JOIN page_labels AS labels USING (page_url)
WHERE views.day BETWEEN first_report_day AND last_report_day AND views.event_name = 'page_view'
GROUP BY 1, 2
ORDER BY page_views DESC, page_url;

CREATE TEMP TABLE section_visits AS
SELECT user_pseudo_id, view_id, section, SUM(active_seconds) AS seconds
FROM web_events
WHERE event_name = 'site_engagement' AND view_id IS NOT NULL
  AND section IS NOT NULL AND active_seconds > 0
GROUP BY user_pseudo_id, view_id, section;

-- Page performance, including measured views with zero reported activity.
-- Auth state here means the state at entry to the view.
WITH page_times AS (
  SELECT user_pseudo_id, view_id, SUM(seconds) AS seconds
  FROM section_visits
  GROUP BY user_pseudo_id, view_id
)
SELECT
  page_view_context.page_group, COALESCE(labels.page_name, 'Page name unavailable') AS page_name, page_view_context.page_url, page_view_context.site_language,
  page_view_context.auth_state AS entry_auth_state, page_view_context.device_category,
  COUNT(*) AS page_views,
  COUNT(DISTINCT views.user_pseudo_id) AS unique_browsers,
  COUNTIF(seconds > 0) AS views_with_measured_activity,
  ROUND(SUM(COALESCE(seconds, 0)), 1) AS total_active_seconds,
  ROUND(AVG(COALESCE(seconds, 0)), 1) AS average_active_seconds_per_view,
  APPROX_QUANTILES(COALESCE(seconds, 0), 100)[OFFSET(50)] AS median_active_seconds,
  APPROX_QUANTILES(COALESCE(seconds, 0), 100)[OFFSET(90)] AS p90_active_seconds
FROM report_views AS views
LEFT JOIN page_times USING (user_pseudo_id, view_id)
LEFT JOIN page_labels AS labels ON labels.page_url = page_view_context.page_url
GROUP BY 1, 2, 3, 4, 5, 6
ORDER BY page_views DESC;

-- Homepage section reach and dwell. A section counts once per page view.
WITH home_totals AS (
  SELECT page_view_context.site_language, page_view_context.device_category, page_view_context.auth_state, COUNT(*) AS homepage_views
  FROM report_views WHERE page_view_context.page_group = 'home'
  GROUP BY 1, 2, 3
)
SELECT
  page_view_context.site_language, page_view_context.device_category,
  COALESCE(page_view_context.auth_state, 'Unknown auth state') AS auth_state_at_entry, sections.section,
  homepage_views, COUNT(*) AS views_with_section_time,
  COUNT(DISTINCT views.user_pseudo_id) AS browsers_with_section_time,
  ROUND(100 * SAFE_DIVIDE(COUNT(*), homepage_views), 1) AS share_of_homepage_views_pct,
  ROUND(SUM(seconds), 1) AS total_active_seconds,
  ROUND(AVG(seconds), 1) AS average_seconds_per_view_with_section_time,
  ROUND(SAFE_DIVIDE(SUM(seconds), homepage_views), 1) AS average_seconds_per_homepage_view
FROM report_views AS views
JOIN section_visits AS sections USING (user_pseudo_id, view_id)
JOIN home_totals AS totals ON totals.site_language = page_view_context.site_language
  AND totals.device_category IS NOT DISTINCT FROM page_view_context.device_category
  AND totals.auth_state IS NOT DISTINCT FROM page_view_context.auth_state
WHERE page_view_context.page_group = 'home'
GROUP BY 1, 2, 3, 4, 5
ORDER BY total_active_seconds DESC;

-- Daily audience and acquisition. Keep browser counts within each row's segment.
SELECT
  day, acquisition_source, acquisition_medium, acquisition_campaign, country, device_category,
  COUNT(DISTINCT user_pseudo_id) AS unique_browsers,
  COUNT(DISTINCT IF(session_id IS NOT NULL,
    CONCAT(user_pseudo_id, ':', CAST(session_id AS STRING)), NULL)) AS sessions,
  COUNT(*) AS page_views
FROM web_events
WHERE day BETWEEN first_report_day AND last_report_day AND event_name = 'page_view'
GROUP BY 1, 2, 3, 4, 5, 6
ORDER BY day DESC, sessions DESC;

-- Most common next measured pages within each browser session.
WITH journey AS (
  SELECT
    page_view_context.page_name AS from_page, page_view_context.page_url AS from_url,
    LEAD(page_view_context.page_name) OVER visit AS to_page,
    LEAD(page_view_context.page_url) OVER visit AS to_url
  FROM report_views
  WHERE page_view_context.session_id IS NOT NULL
  WINDOW visit AS (PARTITION BY user_pseudo_id, page_view_context.session_id ORDER BY page_view_context.event_timestamp, view_id)
)
SELECT from_page, from_url, to_page, to_url, COUNT(*) AS transitions
FROM journey
WHERE to_url IS NOT NULL
GROUP BY 1, 2, 3, 4
ORDER BY transitions DESC;

-- Controls and verified feature outcomes. Pagination destinations are explicit.
SELECT
  page_name, page_url, auth_state, section, action, interaction_kind,
  action_target, target_listing_page, result,
  COUNTIF(event_name = 'ui_interaction') AS interactions,
  COUNTIF(event_name = 'feature_result') AS outcomes,
  COUNT(DISTINCT user_pseudo_id) AS unique_browsers
FROM web_events
WHERE event_name IN ('ui_interaction', 'feature_result')
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9
ORDER BY interactions DESC, outcomes DESC;
