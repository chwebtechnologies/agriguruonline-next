-- BigQuery Standard SQL. Run after the service owners populate the reporting facts
-- described in website-analytics.md. Substitute the approved reporting dataset.
-- Watermarks represent exclusive UTC timestamps through which a source is complete.
DECLARE account_through TIMESTAMP DEFAULT (
  SELECT MAX(complete_through) FROM `analytics_reporting.source_status` WHERE source = 'accounts'
);
DECLARE product_through TIMESTAMP DEFAULT (
  SELECT MAX(complete_through) FROM `analytics_reporting.source_status` WHERE source = 'core_actions'
);
DECLARE trade_through TIMESTAMP DEFAULT (
  SELECT MAX(complete_through) FROM `analytics_reporting.source_status` WHERE source = 'trade_inquiries'
);
DECLARE billing_through TIMESTAMP DEFAULT (
  SELECT MAX(complete_through) FROM `analytics_reporting.source_status` WHERE source = 'billing'
);
DECLARE crm_through TIMESTAMP DEFAULT (
  SELECT MAX(complete_through) FROM `analytics_reporting.source_status` WHERE source = 'crm'
);
DECLARE business_timezone STRING DEFAULT 'Asia/Kolkata';
DECLARE first_signup_day DATE DEFAULT DATE_SUB(CURRENT_DATE(business_timezone), INTERVAL 90 DAY);
DECLARE inquiry_sla_hours INT64 DEFAULT NULL;
DECLARE trial_grace_days INT64 DEFAULT NULL;
DECLARE qualification_window_days INT64 DEFAULT NULL;
DECLARE renewal_grace_days INT64 DEFAULT NULL;

-- Source-ready dates. Show these alongside every downstream result.
SELECT account_through, product_through, trade_through, billing_through, crm_through,
  inquiry_sla_hours, trial_grace_days, qualification_window_days, renewal_grace_days;

WITH days AS (
  SELECT day
  FROM UNNEST(GENERATE_DATE_ARRAY(first_signup_day, DATE_SUB(CURRENT_DATE(business_timezone), INTERVAL 1 DAY))) AS day
),
signups AS (
  SELECT DATE(created_at, business_timezone) AS day, COUNTIF(origin = 'web') AS web_accounts,
    COUNTIF(origin IS NULL OR origin = 'unknown') AS origin_unknown
  FROM `analytics_reporting.accounts`
  WHERE created_at < account_through GROUP BY 1
),
trade AS (
  SELECT DATE(accepted_at, business_timezone) AS day, COUNTIF(origin = 'web') AS web_inquiries
  FROM `analytics_reporting.trade_inquiries`
  WHERE accepted_at < trade_through GROUP BY 1
),
trials AS (
  SELECT DATE(trial_started_at, business_timezone) AS day, COUNT(*) AS new_trials
  FROM `analytics_reporting.billing_accounts`
  WHERE trial_started_at < billing_through GROUP BY 1
),
paid AS (
  SELECT DATE(first_paid_at, business_timezone) AS day, COUNT(*) AS new_paid_accounts
  FROM `analytics_reporting.billing_accounts`
  WHERE first_paid_at < billing_through GROUP BY 1
)
SELECT days.day,
  IF(TIMESTAMP(DATE_ADD(days.day, INTERVAL 1 DAY), business_timezone) <= account_through, COALESCE(web_accounts, 0), NULL) AS new_web_accounts,
  IF(TIMESTAMP(DATE_ADD(days.day, INTERVAL 1 DAY), business_timezone) <= account_through, COALESCE(origin_unknown, 0), NULL) AS origin_unknown,
  IF(TIMESTAMP(DATE_ADD(days.day, INTERVAL 1 DAY), business_timezone) <= trade_through, COALESCE(web_inquiries, 0), NULL) AS accepted_web_inquiries,
  IF(TIMESTAMP(DATE_ADD(days.day, INTERVAL 1 DAY), business_timezone) <= billing_through, COALESCE(new_trials, 0), NULL) AS new_trials_all_platforms,
  IF(TIMESTAMP(DATE_ADD(days.day, INTERVAL 1 DAY), business_timezone) <= billing_through, COALESCE(new_paid_accounts, 0), NULL) AS new_paid_all_platforms
FROM days
LEFT JOIN signups USING (day)
LEFT JOIN trade USING (day)
LEFT JOIN trials USING (day)
LEFT JOIN paid USING (day)
ORDER BY days.day DESC;

-- A core action is a persisted commodity/freight save, alert creation,
-- accepted trade inquiry or successful confirmation/contract submission.
WITH signup_rows AS (
  SELECT account_key, created_at, origin,
    DATE(created_at, business_timezone) AS signup_day
  FROM `analytics_reporting.accounts`
  WHERE created_at < account_through
  QUALIFY ROW_NUMBER() OVER (PARTITION BY account_key ORDER BY created_at) = 1
),
eligible AS (
  SELECT *,
    TIMESTAMP_ADD(created_at, INTERVAL 168 HOUR) <= product_through AS mature_7d,
    TIMESTAMP(DATE_ADD(signup_day, INTERVAL 14 DAY), business_timezone) <= product_through AS mature_week_1,
    TIMESTAMP(DATE_ADD(signup_day, INTERVAL 37 DAY), business_timezone) <= product_through AS mature_day_30
  FROM signup_rows
  WHERE signup_day >= first_signup_day AND origin = 'web'
),
observed AS (
  SELECT signup.account_key, signup.signup_day, signup.mature_7d, signup.mature_week_1, signup.mature_day_30,
    MIN(events.occurred_at) AS first_core_action_at,
    COUNTIF(DATE_DIFF(DATE(events.occurred_at, business_timezone), signup.signup_day, DAY) BETWEEN 7 AND 13) > 0 AS week_1_return,
    COUNTIF(DATE_DIFF(DATE(events.occurred_at, business_timezone), signup.signup_day, DAY) BETWEEN 30 AND 36) > 0 AS day_30_return
  FROM eligible AS signup
  LEFT JOIN `analytics_reporting.core_actions` AS events ON events.account_key = signup.account_key
    AND events.occurred_at >= signup.created_at
    AND events.occurred_at < LEAST(product_through, TIMESTAMP(DATE_ADD(signup.signup_day, INTERVAL 37 DAY), business_timezone))
    AND events.action IN ('commodity_saved', 'freight_saved', 'alert_created', 'inquiry_accepted',
      'confirmation_submitted', 'contract_submitted')
  GROUP BY 1, 2, 3, 4, 5
),
cohort_counts AS (
  SELECT DATE_TRUNC(signup.signup_day, WEEK(MONDAY)) AS signup_week,
    COUNT(*) AS web_signups,
    COUNTIF(observed.mature_7d) AS activation_eligible,
    COUNTIF(observed.mature_7d AND observed.first_core_action_at < TIMESTAMP_ADD(signup.created_at, INTERVAL 168 HOUR)) AS activated,
    COUNTIF(observed.mature_week_1) AS week_1_eligible,
    COUNTIF(observed.mature_week_1 AND observed.week_1_return) AS week_1_returned,
    COUNTIF(observed.mature_day_30) AS day_30_eligible,
    COUNTIF(observed.mature_day_30 AND observed.day_30_return) AS day_30_returned
  FROM eligible AS signup JOIN observed USING (account_key)
  GROUP BY 1
)
SELECT *, SAFE_DIVIDE(activated, activation_eligible) AS activation_rate,
  SAFE_DIVIDE(week_1_returned, week_1_eligible) AS week_1_return_rate,
  SAFE_DIVIDE(day_30_returned, day_30_eligible) AS day_30_return_rate
FROM cohort_counts ORDER BY signup_week DESC;

SELECT DATE_TRUNC(DATE(occurred_at, business_timezone), WEEK(MONDAY)) AS week_start,
  COUNT(DISTINCT account_key) AS accounts_with_core_action
FROM `analytics_reporting.core_actions`
WHERE occurred_at < product_through AND action IN ('commodity_saved', 'freight_saved', 'alert_created',
  'inquiry_accepted', 'confirmation_submitted', 'contract_submitted')
GROUP BY 1 ORDER BY week_start DESC;

-- The source must provide one row per accepted inquiry and its first substantive reply.
WITH inquiries AS (
  SELECT DATE_TRUNC(DATE(accepted_at, business_timezone), WEEK(MONDAY)) AS received_week,
    TIMESTAMP_ADD(accepted_at, INTERVAL inquiry_sla_hours HOUR) <= trade_through AS sla_eligible,
    TIMESTAMP_DIFF(first_reply_at, accepted_at, SECOND) AS response_seconds
  FROM `analytics_reporting.trade_inquiries`
  WHERE origin = 'web' AND accepted_at < trade_through
)
SELECT received_week, COUNT(*) AS accepted_web_inquiries,
  APPROX_QUANTILES(IF(response_seconds >= 0, response_seconds, NULL), 100)[SAFE_OFFSET(50)] / 3600 AS median_reply_hours_among_replied,
  IF(inquiry_sla_hours IS NULL, NULL, COUNTIF(sla_eligible)) AS eligible,
  SAFE_DIVIDE(COUNTIF(sla_eligible AND response_seconds BETWEEN 0 AND inquiry_sla_hours * 3600),
    COUNTIF(sla_eligible)) AS reply_within_sla_rate
FROM inquiries GROUP BY 1 ORDER BY received_week DESC;

-- The billing owner supplies first settled paid timestamp after deduplicating
-- callbacks, applying refunds, and matching membership activation.
WITH trial_members AS (
  SELECT account_key, trial_started_at, trial_expires_at, first_paid_at,
    TIMESTAMP_ADD(trial_expires_at, INTERVAL trial_grace_days DAY) AS trial_conversion_deadline
  FROM `analytics_reporting.billing_accounts`
  WHERE trial_started_at < billing_through
)
SELECT DATE_TRUNC(DATE(trial_started_at, business_timezone), MONTH) AS trial_month,
  COUNT(*) AS trial_starters,
  IF(trial_grace_days IS NULL, NULL, COUNTIF(trial_conversion_deadline <= billing_through)) AS eligible,
  SAFE_DIVIDE(COUNTIF(trial_conversion_deadline <= billing_through
    AND first_paid_at >= trial_started_at AND first_paid_at <= trial_conversion_deadline),
    COUNTIF(trial_conversion_deadline <= billing_through)) AS trial_to_paid_rate
FROM trial_members GROUP BY 1 ORDER BY trial_month DESC;

-- CRM intake is already deduplicated to one row per accepted lead.
WITH leads AS (
  SELECT DATE_TRUNC(DATE(accepted_at, business_timezone), WEEK(MONDAY)) AS received_week,
    source, accepted_at, qualified_at,
    TIMESTAMP_ADD(accepted_at, INTERVAL qualification_window_days DAY) AS qualification_deadline
  FROM `analytics_reporting.crm_leads`
  WHERE accepted_at < crm_through
)
SELECT received_week, source, COUNT(*) AS accepted,
  IF(qualification_window_days IS NULL, NULL, COUNTIF(qualification_deadline <= crm_through)) AS eligible,
  SAFE_DIVIDE(COUNTIF(qualification_deadline <= crm_through AND qualified_at BETWEEN accepted_at AND qualification_deadline),
    COUNTIF(qualification_deadline <= crm_through)) AS qualified_rate
FROM leads GROUP BY 1, 2 ORDER BY received_week DESC;

-- Canonical trade rows are limited to confirmed, commercially eligible deals.
-- Original currencies are kept separate until Finance provides an FX policy.
SELECT DATE_TRUNC(DATE(confirmed_at, business_timezone), MONTH) AS confirmed_month, currency,
  COUNT(*) AS confirmed_deals, COUNTIF(amount IS NULL) AS deals_missing_amount,
  IF(COUNTIF(amount IS NULL) = 0, SUM(amount), NULL) AS gross_trade_value
FROM `analytics_reporting.confirmed_deals`
WHERE confirmed_at < crm_through
GROUP BY 1, 2 ORDER BY confirmed_month DESC, currency;

-- One opening/closing snapshot per paid account and currency. Account-level
-- flags use first-party history and exclude test or refunded activations.
SELECT month_start, currency,
  COUNTIF(opening_paid) AS opening_paid_accounts,
  COUNTIF(closing_paid) AS closing_paid_accounts,
  COUNTIF(opening_paid AND NOT closing_paid) AS churned_accounts,
  SAFE_DIVIDE(COUNTIF(opening_paid AND NOT closing_paid), COUNTIF(opening_paid)) AS paid_account_churn,
  IF(COUNTIF(closing_paid AND closing_mrr IS NULL) = 0, SUM(IF(closing_paid, closing_mrr, 0)), NULL) AS closing_mrr
FROM `analytics_reporting.paid_month_end`
WHERE TIMESTAMP(DATE_ADD(month_start, INTERVAL 1 MONTH), business_timezone) <= billing_through
GROUP BY 1, 2 ORDER BY month_start DESC, currency;

WITH renewals AS (
  SELECT DATE_TRUNC(DATE(first_renewal_due_at, business_timezone), MONTH) AS due_month,
    first_renewal_due_at, renewed_at,
    TIMESTAMP_ADD(first_renewal_due_at, INTERVAL renewal_grace_days DAY) AS renewal_deadline
  FROM `analytics_reporting.first_renewals`
  WHERE first_renewal_due_at < billing_through
)
SELECT due_month, COUNT(*) AS due,
  IF(renewal_grace_days IS NULL, NULL, COUNTIF(renewal_deadline <= billing_through)) AS eligible,
  SAFE_DIVIDE(COUNTIF(renewal_deadline <= billing_through AND renewed_at BETWEEN first_renewal_due_at AND renewal_deadline),
    COUNTIF(renewal_deadline <= billing_through)) AS first_renewal_rate
FROM renewals GROUP BY 1 ORDER BY due_month DESC;
