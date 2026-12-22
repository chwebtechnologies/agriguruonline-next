-- BigQuery Standard SQL. Run in asia-south2. GA4 event_date uses the property's GMT reporting day.
DECLARE last_report_day DATE DEFAULT DATE_SUB(CURRENT_DATE('UTC'), INTERVAL 4 DAY);
DECLARE first_report_day DATE DEFAULT DATE_SUB(last_report_day, INTERVAL 27 DAY);
DECLARE first_export_day DATE;
DECLARE first_history_day DATE DEFAULT DATE_SUB(first_report_day, INTERVAL 365 DAY);

-- Check coverage before interpreting any result. Missing tables are not zero-traffic days.
CREATE TEMP TABLE daily_exports AS
SELECT PARSE_DATE('%Y%m%d', SUBSTR(table_name, 8)) AS day
FROM `agriguru-online-acd8d.analytics_475059563.INFORMATION_SCHEMA.TABLES`
WHERE REGEXP_CONTAINS(table_name, r'^events_[0-9]{8}$');

SET first_export_day = (SELECT MIN(day) FROM daily_exports);

SELECT first_export_day, first_report_day, last_report_day,
  ARRAY(SELECT day FROM UNNEST(GENERATE_DATE_ARRAY(first_report_day, last_report_day)) AS day
    WHERE day NOT IN (SELECT day FROM daily_exports) ORDER BY day) AS missing_export_days;

CREATE TEMP TABLE all_web_events AS
SELECT
  PARSE_DATE('%Y%m%d', event_date) AS day,
  event_timestamp,
  batch_page_id,
  batch_ordering_id,
  batch_event_index,
  event_name,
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
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'attempt_id') AS attempt_id,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'action_name') AS market_action,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'market_tab') AS market_tab,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'failure_class') AS failure_class,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'metric_name') AS metric_name,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'metric_id') AS metric_id,
  (SELECT COALESCE(value.double_value, value.float_value, value.int_value)
    FROM UNNEST(event_params) WHERE key = 'metric_value') AS metric_value,
  (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'release') AS release,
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
  AND (event_name = 'page_view' OR _TABLE_SUFFIX >= FORMAT_DATE('%Y%m%d', first_report_day));

-- Event totals use all eligible measured events. Identity-based reporting uses
-- only cookie-enabled rows with a browser ID. Report GA4 browser IDs as browsers.
CREATE TEMP TABLE web_events AS
SELECT * FROM all_web_events WHERE analytics_storage = 'Yes' AND user_pseudo_id IS NOT NULL;

-- Client audience for the selected period. A browser that opens multiple pages counts once.
SELECT
  COUNT(*) AS page_views,
  COUNTIF(analytics_storage = 'Yes' AND user_pseudo_id IS NOT NULL) AS page_views_with_cookie_enabled_browser,
  COUNT(DISTINCT IF(analytics_storage = 'Yes', user_pseudo_id, NULL)) AS unique_cookie_enabled_browsers
FROM all_web_events
WHERE event_name = 'page_view' AND day BETWEEN first_report_day AND last_report_day;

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
  COUNT(DISTINCT IF(s.visit_number > 1, p.user_pseudo_id, NULL)) AS returning_measured_browsers
FROM web_events AS p
LEFT JOIN ranked_sessions AS s USING (user_pseudo_id, session_id)
WHERE p.event_name = 'page_view' AND p.day BETWEEN first_report_day AND last_report_day
GROUP BY 1
ORDER BY 1;

-- Confirmed watchlist adds by catalog product. Repeated events for one journey count once.
WITH successful_adds AS (
  SELECT * FROM all_web_events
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
  COUNT(*) AS successful_adds,
  COUNT(DISTINCT IF(analytics_storage = 'Yes', adds.user_pseudo_id, NULL)) AS measured_cookie_enabled_browsers
FROM successful_adds AS adds
LEFT JOIN product_names AS names USING (product_id)
GROUP BY 1, 2, 3, 4, 5, 6, 7
ORDER BY week_start DESC, successful_adds DESC, product_name;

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
  COUNT(DISTINCT IF(event_name = 'page_view' AND analytics_storage = 'Yes', user_pseudo_id, NULL)) AS cookie_enabled_browsers,
  COUNT(DISTINCT IF(event_name = 'page_view' AND analytics_storage = 'Yes' AND session_id IS NOT NULL,
    CONCAT(user_pseudo_id, ':', CAST(session_id AS STRING)), NULL)) AS cookie_enabled_sessions,
  COUNTIF(event_name = 'sign_up') AS measured_signup_events,
  COUNTIF(event_name = 'generate_lead' AND lead_source = 'contact_submit') AS contact_lead_events,
  COUNTIF(event_name = 'generate_lead' AND lead_source = 'inquiry_submit') AS inquiry_lead_events,
  COUNTIF(event_name = 'generate_lead' AND lead_source = 'offer_submit') AS offer_lead_events,
  COUNT(DISTINCT IF(event_name = 'add_product_result' AND outcome = 'success', journey_id, NULL)) AS successful_watchlist_journeys,
  COUNTIF(event_name = 'feature_result' AND action = 'smart_docs_submit_confirmation' AND result = 'success') AS smart_docs_confirmation_submissions,
  COUNTIF(event_name = 'feature_result' AND action = 'smart_docs_submit_contract' AND result = 'success') AS smart_docs_contract_submissions,
  COUNTIF(event_name = 'feature_result' AND action = 'trial_activation' AND result = 'success') AS trial_activation_events,
  COUNTIF(event_name = 'feature_result' AND action = 'paid_membership_activation' AND result = 'success') AS confirmed_paid_activation_events
FROM all_web_events
WHERE day BETWEEN first_report_day AND last_report_day
GROUP BY 1
ORDER BY 1;

-- Account activation and retention require first-party account and product records.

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
  COUNT(DISTINCT IF(analytics_storage = 'Yes', user_pseudo_id, NULL)) AS measured_cookie_enabled_browsers,
  COUNTIF(analytics_storage = 'Yes' AND user_pseudo_id IS NOT NULL AND view_id IS NOT NULL) AS views_eligible_for_timing
FROM all_web_events AS views LEFT JOIN page_labels AS labels USING (page_url)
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
  COUNT(DISTINCT IF(analytics_storage = 'Yes', user_pseudo_id, NULL)) AS cookie_enabled_browsers
FROM all_web_events
WHERE event_name IN ('ui_interaction', 'feature_result')
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9
ORDER BY interactions DESC, outcomes DESC;

-- Daily scorecard. The date spine preserves an unavailable export day as NULL.
-- A delivered shard can still be revised. Use D-4 for the reviewed dashboard.
WITH daily AS (
  SELECT day,
    COUNTIF(event_name = 'page_view') AS page_views,
    COUNTIF(event_name = 'page_view' AND analytics_storage = 'Yes' AND user_pseudo_id IS NOT NULL) AS eligible_page_views,
    COUNT(DISTINCT IF(event_name = 'page_view' AND analytics_storage = 'Yes', user_pseudo_id, NULL)) AS cookie_enabled_browsers,
    COUNTIF(event_name = 'sign_up') AS signup_events,
    COUNTIF(event_name = 'generate_lead') AS measured_lead_events,
    COUNTIF(event_name = 'trial_activation_success') AS measured_trial_events,
    COUNTIF(event_name = 'paid_membership_activation_success') AS measured_paid_capture_events,
    COUNT(DISTINCT IF(event_name = 'add_product_result' AND outcome = 'success', journey_id, NULL)) AS product_add_journeys
  FROM all_web_events
  WHERE day BETWEEN first_report_day AND last_report_day
  GROUP BY day
)
SELECT calendar_day AS day, exports.day IS NOT NULL AS export_delivered,
  IF(exports.day IS NOT NULL, COALESCE(daily.page_views, 0), NULL) AS page_views,
  IF(exports.day IS NOT NULL, COALESCE(daily.cookie_enabled_browsers, 0), NULL) AS cookie_enabled_browsers,
  SAFE_DIVIDE(daily.eligible_page_views, daily.page_views) AS cookie_enabled_view_share,
  IF(exports.day IS NOT NULL, COALESCE(daily.signup_events, 0), NULL) AS measured_signup_events,
  IF(exports.day IS NOT NULL, COALESCE(daily.measured_lead_events, 0), NULL) AS measured_lead_events,
  IF(exports.day IS NOT NULL, COALESCE(daily.measured_trial_events, 0), NULL) AS measured_trial_events,
  IF(exports.day IS NOT NULL, COALESCE(daily.measured_paid_capture_events, 0), NULL) AS measured_paid_capture_events,
  IF(exports.day IS NOT NULL, COALESCE(daily.product_add_journeys, 0), NULL) AS product_add_journeys
FROM UNNEST(GENERATE_DATE_ARRAY(first_report_day, last_report_day)) AS calendar_day
LEFT JOIN daily_exports AS exports ON exports.day = calendar_day
LEFT JOIN daily ON daily.day = calendar_day
ORDER BY day DESC;

-- Attempt diagnostics. Attribute the attempt to its start day even if the result
-- was received later. Pending starts and duplicate terminal hits stay visible.
WITH attempts AS (
  SELECT attempt_id, REGEXP_REPLACE(event_name, r'_(start|result)$', '') AS flow,
    MIN(IF(ENDS_WITH(event_name, '_start'), day, NULL)) AS start_day,
    COUNTIF(ENDS_WITH(event_name, '_start')) AS start_hits,
    COUNTIF(ENDS_WITH(event_name, '_result')) AS result_hits,
    ARRAY_AGG(IF(ENDS_WITH(event_name, '_result'), outcome, NULL) IGNORE NULLS
      ORDER BY event_timestamp DESC, batch_ordering_id DESC, batch_event_index DESC LIMIT 1)[SAFE_OFFSET(0)] AS outcome
  FROM all_web_events
  WHERE attempt_id IS NOT NULL AND REGEXP_CONTAINS(event_name,
    r'^(otp_verify|otp_resend|inquiry_submit|trial_activation|checkout|smart_docs_submit)_(start|result)$')
  GROUP BY 1, 2
)
SELECT start_day, flow, COUNTIF(start_hits > 0) AS started, COUNTIF(start_hits > 0 AND result_hits > 0) AS with_result,
  COUNTIF(outcome = 'success' AND start_hits > 0) AS successful,
  COUNTIF(outcome = 'failure' AND start_hits > 0) AS failed,
  COUNTIF(outcome = 'blocked' AND start_hits > 0) AS blocked,
  COUNTIF(outcome = 'cancelled' AND start_hits > 0) AS cancelled,
  COUNTIF(outcome = 'recovered' AND start_hits > 0) AS recovered,
  COUNTIF(start_hits > 0 AND result_hits = 0) AS without_result,
  COUNTIF(start_hits = 0) AS result_without_start,
  COUNTIF(start_hits > 1 OR result_hits > 1) AS duplicate_attempts,
  SAFE_DIVIDE(COUNTIF(outcome = 'success' AND start_hits > 0),
    COUNTIF(outcome IN ('success', 'failure') AND start_hits > 0)) AS observed_success_rate
FROM attempts
GROUP BY 1, 2
ORDER BY start_day DESC, flow;

-- Ordered session funnel, using GA's event batch fields when timestamps tie.
WITH ordered AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY user_pseudo_id, session_id
    ORDER BY event_timestamp, batch_page_id, batch_ordering_id, batch_event_index) AS step_order
  FROM web_events
  WHERE day BETWEEN first_report_day AND last_report_day AND session_id IS NOT NULL
    AND event_name IN ('page_view', 'auth_start', 'login', 'sign_up')
),
guest_entries AS (
  SELECT user_pseudo_id, session_id, ARRAY_AGG(STRUCT(day, device_category, site_language, step_order)
    ORDER BY step_order LIMIT 1)[OFFSET(0)] AS entry
  FROM ordered WHERE event_name = 'page_view' AND auth_state = 'guest'
  GROUP BY 1, 2
),
auth_starts AS (
  SELECT guests.user_pseudo_id, guests.session_id, guests.entry,
    MIN(events.step_order) AS auth_start_order
  FROM guest_entries AS guests
  LEFT JOIN ordered AS events ON events.user_pseudo_id = guests.user_pseudo_id
    AND events.session_id = guests.session_id AND events.step_order > guests.entry.step_order
    AND events.event_name = 'auth_start'
  GROUP BY 1, 2, 3
),
auth_outcomes AS (
  SELECT starts.user_pseudo_id, starts.session_id, starts.entry, starts.auth_start_order,
    COALESCE(LOGICAL_OR(events.event_name = 'sign_up'), FALSE) AS signup,
    COALESCE(LOGICAL_OR(events.event_name = 'login'), FALSE) AS login
  FROM auth_starts AS starts
  LEFT JOIN ordered AS events ON events.user_pseudo_id = starts.user_pseudo_id
    AND events.session_id = starts.session_id AND events.step_order > starts.auth_start_order
    AND events.event_name IN ('sign_up', 'login')
  GROUP BY 1, 2, 3, 4
)
SELECT DATE_TRUNC(entry.day, WEEK(MONDAY)) AS week_start, entry.device_category, entry.site_language,
  COUNT(*) AS guest_sessions,
  COUNTIF(auth_start_order IS NOT NULL) AS sessions_starting_auth,
  COUNTIF(signup) AS sessions_completing_signup,
  COUNTIF(login) AS sessions_completing_login,
  SAFE_DIVIDE(COUNTIF(signup), COUNT(*)) AS measured_signup_rate
FROM auth_outcomes
GROUP BY 1, 2, 3
ORDER BY week_start DESC;

-- Watchlist journeys. The entry represents a form that opened in the selected
-- window. Report use after release, allowing for a full end-of-window buffer.
WITH opens AS (
  SELECT journey_id, day, surface, device_category, event_timestamp AS opened_at
  FROM all_web_events
  WHERE event_name = 'add_product_form_open' AND journey_id IS NOT NULL
    AND day BETWEEN first_report_day AND last_report_day
  QUALIFY ROW_NUMBER() OVER (PARTITION BY journey_id ORDER BY event_timestamp) = 1
),
results AS (
  SELECT journey_id, MAX(IF(event_name = 'add_product_submit', event_timestamp, NULL)) AS submitted_at,
    MAX(IF(event_name = 'add_product_result' AND outcome = 'success', event_timestamp, NULL)) AS accepted_at
  FROM all_web_events
  WHERE event_name IN ('add_product_submit', 'add_product_result') AND journey_id IS NOT NULL
  GROUP BY 1
)
SELECT DATE_TRUNC(day, WEEK(MONDAY)) AS week_start, surface, device_category,
  COUNT(*) AS opened, COUNTIF(submitted_at >= opened_at) AS submitted,
  COUNTIF(accepted_at >= opened_at) AS accepted,
  SAFE_DIVIDE(COUNTIF(accepted_at >= opened_at), COUNT(*)) AS completion_rate
FROM opens LEFT JOIN results USING (journey_id)
GROUP BY 1, 2, 3
ORDER BY 1 DESC, 2, 3;

-- Freight add rates use correlated attempts starting from this instrumentation release.
WITH freight_attempts AS (
  SELECT attempt_id,
    MIN(IF(outcome IS NULL, day, NULL)) AS attempt_day,
    COUNTIF(outcome IS NULL) AS started,
    COUNTIF(outcome = 'success') AS success,
    COUNTIF(outcome = 'failure') AS failure
  FROM all_web_events
  WHERE event_name = 'market_action' AND market_action = 'add_submit'
    AND market_tab = 'freight_rate' AND attempt_id IS NOT NULL
  GROUP BY 1
)
SELECT attempt_day, COUNTIF(started > 0) AS submitted, COUNTIF(started > 0 AND success > 0) AS accepted,
  COUNTIF(started > 0 AND success = 0 AND failure > 0) AS failed,
  SAFE_DIVIDE(COUNTIF(started > 0 AND success > 0), COUNTIF(started > 0)) AS completion_rate
FROM freight_attempts
GROUP BY 1
ORDER BY 1 DESC;

-- Field data collected from eligible browser loads. A revision of a metric ID
-- replaces its earlier sample. LCP and INP are milliseconds, CLS is unitless.
WITH samples AS (
  SELECT day, metric_name, metric_value, page_group, device_category, release
  FROM web_events
  WHERE event_name = 'web_vital' AND metric_id IS NOT NULL AND metric_value >= 0
  QUALIFY ROW_NUMBER() OVER (PARTITION BY user_pseudo_id, metric_id, metric_name
    ORDER BY event_timestamp DESC, batch_ordering_id DESC, batch_event_index DESC) = 1
)
SELECT DATE_TRUNC(day, WEEK(MONDAY)) AS week_start, page_group, device_category, release, metric_name,
  COUNT(*) AS samples, APPROX_QUANTILES(metric_value, 100)[OFFSET(75)] AS p75
FROM samples
GROUP BY 1, 2, 3, 4, 5
ORDER BY 1 DESC, 2, 3, 5;

-- Use the earliest page view in each cookie-enabled session for acquisition
-- and editorial landing reports. The reporting period is applied after entry.
CREATE TEMP TABLE measured_landings AS
SELECT user_pseudo_id, session_id, day, event_timestamp, page_url, page_group,
  acquisition_source, acquisition_medium, acquisition_campaign, device_category, site_language
FROM web_events
WHERE event_name = 'page_view' AND session_id IS NOT NULL
QUALIFY ROW_NUMBER() OVER (PARTITION BY user_pseudo_id, session_id
  ORDER BY event_timestamp, batch_page_id, batch_ordering_id, batch_event_index) = 1;

WITH lead_sessions AS (
  SELECT user_pseudo_id, session_id, MAX(event_timestamp) AS lead_at
  FROM web_events
  WHERE event_name = 'generate_lead' AND session_id IS NOT NULL
  GROUP BY 1, 2
)
SELECT DATE_TRUNC(entries.day, WEEK(MONDAY)) AS week_start,
  acquisition_source, acquisition_medium, acquisition_campaign, page_group AS landing_group,
  COUNT(*) AS cookie_enabled_sessions, COUNTIF(lead_at >= entries.event_timestamp) AS sessions_with_lead,
  SAFE_DIVIDE(COUNTIF(lead_at >= entries.event_timestamp), COUNT(*)) AS measured_session_lead_rate
FROM measured_landings AS entries LEFT JOIN lead_sessions USING (user_pseudo_id, session_id)
WHERE entries.day BETWEEN first_report_day AND last_report_day
GROUP BY 1, 2, 3, 4, 5 ORDER BY week_start DESC, cookie_enabled_sessions DESC;

WITH market_visits AS (
  SELECT user_pseudo_id, session_id, MAX(event_timestamp) AS last_market_step
  FROM web_events
  WHERE session_id IS NOT NULL
    AND ((event_name = 'page_view' AND page_group IN ('product', 'category', 'product-charts', 'freight-charts', 'membership'))
      OR (event_name = 'generate_lead' AND lead_source IN ('inquiry_submit', 'offer_submit')))
  GROUP BY 1, 2
)
SELECT DATE_TRUNC(entries.day, WEEK(MONDAY)) AS week_start, entries.page_group, entries.page_url, entries.site_language,
  COUNT(*) AS editorial_landing_sessions,
  COUNTIF(last_market_step > entries.event_timestamp) AS sessions_reaching_market,
  SAFE_DIVIDE(COUNTIF(last_market_step > entries.event_timestamp), COUNT(*)) AS editorial_to_market_rate
FROM measured_landings AS entries LEFT JOIN market_visits USING (user_pseudo_id, session_id)
WHERE entries.day BETWEEN first_report_day AND last_report_day
  AND entries.page_group IN ('news', 'market-updates', 'events')
GROUP BY 1, 2, 3, 4 ORDER BY week_start DESC, editorial_landing_sessions DESC;

WITH market_sessions AS (
  SELECT user_pseudo_id, session_id, surface, market_tab,
    MIN(IF(event_name = 'market_view', event_timestamp, NULL)) AS exposed_at,
    ARRAY_AGG(IF(event_name = 'market_view', STRUCT(day, device_category), NULL) IGNORE NULLS
      ORDER BY event_timestamp LIMIT 1)[SAFE_OFFSET(0)] AS entry,
    MAX(IF(event_name = 'market_action' AND market_action = 'chart_select', event_timestamp, NULL)) AS last_selection
  FROM web_events
  WHERE day BETWEEN first_report_day AND last_report_day AND session_id IS NOT NULL
    AND event_name IN ('market_view', 'market_action')
  GROUP BY 1, 2, 3, 4
)
SELECT DATE_TRUNC(entry.day, WEEK(MONDAY)) AS week_start, surface, market_tab, entry.device_category,
  COUNT(*) AS exposed_sessions, COUNTIF(last_selection >= exposed_at) AS selected_sessions,
  SAFE_DIVIDE(COUNTIF(last_selection >= exposed_at), COUNT(*)) AS chart_select_rate
FROM market_sessions WHERE exposed_at IS NOT NULL
GROUP BY 1, 2, 3, 4 ORDER BY week_start DESC, exposed_sessions DESC;

-- Public report engagement and entitlement outcomes by safe report URL.
WITH readers AS (
  SELECT user_pseudo_id, session_id, page_url,
    ARRAY_AGG(STRUCT(day, view_id, site_language, device_category) ORDER BY event_timestamp LIMIT 1)[OFFSET(0)] AS opened
  FROM web_events
  WHERE page_group = 'market-reports' AND event_name = 'market_report_open' AND session_id IS NOT NULL
    AND day BETWEEN first_report_day AND last_report_day
  GROUP BY 1, 2, 3
),
engaged_views AS (
  SELECT user_pseudo_id, view_id
  FROM section_visits
  GROUP BY 1, 2 HAVING SUM(seconds) >= 30
)
SELECT DATE_TRUNC(opened.day, WEEK(MONDAY)) AS week_start, page_url, opened.site_language, opened.device_category,
  COUNT(*) AS report_reader_sessions, COUNTIF(engaged_views.view_id IS NOT NULL) AS engaged_reader_sessions,
  SAFE_DIVIDE(COUNTIF(engaged_views.view_id IS NOT NULL), COUNT(*)) AS engaged_reader_rate
FROM readers
LEFT JOIN engaged_views ON engaged_views.user_pseudo_id = readers.user_pseudo_id AND engaged_views.view_id = readers.opened.view_id
GROUP BY 1, 2, 3, 4 ORDER BY week_start DESC, report_reader_sessions DESC;

-- Keep report blocking/errors and operating signals countable without browser IDs.
SELECT day, event_name, page_group,
  IF(event_name IN ('report_access_result','market_report_open','content_engaged'), page_url, NULL) AS content_url,
  site_language, device_category, outcome, failure_class, COUNT(*) AS measured_events
FROM all_web_events
WHERE day BETWEEN first_report_day AND last_report_day
  AND event_name IN ('catalog_search_result','catalog_filter_apply','alert_create_result','report_access_result',
    'market_report_open','content_engaged','editorial_market_cta','checkout_gateway_error','smart_docs_workspace_ready')
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8 ORDER BY day DESC, measured_events DESC;
