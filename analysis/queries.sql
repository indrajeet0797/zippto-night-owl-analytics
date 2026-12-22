-- =============================================================================
-- Zippto Night Owl — Cleaning Pipeline & 12 Verified Business Questions (SQL)
-- Dialect: PostgreSQL / DuckDB
-- Source files: orders.csv, customers.csv, stores.csv, riders.csv,
--               experiment_assignment.csv, cost_sheet.json, cost_rider_by_hour.csv
-- =============================================================================

-- Step 0: Deduplicate by order_id (removes 3,702 duplicate rows:
--         1,133 exact full-row + 2,569 cross-format UTC/IST or spelling variants)
CREATE OR REPLACE VIEW dedup_orders AS
SELECT *
FROM (
  SELECT
    *,
    ROW_NUMBER() OVER (
      PARTITION BY order_id
      ORDER BY CASE WHEN source_system = 'app' THEN 0 ELSE 1 END
    ) AS rn
  FROM orders
) t
WHERE rn = 1;

-- Step 1: Canonicalize city spelling and convert legacy_pos UTC timestamps to IST (+05:30)
CREATE OR REPLACE VIEW clean_orders_base AS
SELECT
  order_id,
  customer_id,
  store_id,
  rider_id,
  CASE LOWER(TRIM(city))
    WHEN 'bengaluru' THEN 'Bengaluru'
    WHEN 'bangalore' THEN 'Bengaluru'
    WHEN 'blr'       THEN 'Bengaluru'
    WHEN 'mumbai'    THEN 'Mumbai'
    WHEN 'bombay'    THEN 'Mumbai'
    WHEN 'gurugram'  THEN 'Gurugram'
    WHEN 'gurgaon'   THEN 'Gurugram'
    WHEN 'hyderabad' THEN 'Hyderabad'
    WHEN 'hyd'       THEN 'Hyderabad'
    ELSE TRIM(city)
  END AS city,
  CASE
    WHEN source_system = 'legacy_pos' OR created_at LIKE '%Z'
      THEN CAST(REPLACE(REPLACE(created_at, 'T', ' '), 'Z', '') AS TIMESTAMP) + INTERVAL '5 hours 30 minutes'
    ELSE CAST(created_at AS TIMESTAMP)
  END AS created_at_ist,
  source_system,
  status,
  gmv,
  discount,
  delivery_fee,
  promo_code,
  promised_minutes,
  delivered_minutes,
  is_test
FROM dedup_orders;

-- Step 2: Separate cleaned delivered orders and linked refund rows (strip '-R')
CREATE OR REPLACE VIEW clean_delivered_orders AS
SELECT *
FROM clean_orders_base
WHERE is_test = FALSE
  AND status = 'DELIVERED';

CREATE OR REPLACE VIEW clean_refunds AS
SELECT
  REPLACE(order_id, '-R', '') AS base_order_id,
  SUM(ABS(gmv)) AS refunded_gmv
FROM clean_orders_base
WHERE is_test = FALSE
  AND status = 'REFUNDED'
GROUP BY REPLACE(order_id, '-R', '');

-- =============================================================================
-- Q1: How many delivered orders are there after cleaning (all 16 weeks)?
-- Verified Answer: 316,981
-- =============================================================================
SELECT COUNT(*) AS delivered_orders
FROM clean_delivered_orders;

-- =============================================================================
-- Q2: Net GMV (GMV minus refunds) by city since launch, ranked
-- Verified Answer: #1 Bengaluru ₹3,21,23,771.74 | #2 Mumbai ₹2,91,64,027.49
--                  #3 Gurugram  ₹1,70,17,372.66 | #4 Hyderabad ₹1,68,15,852.52
-- =============================================================================
SELECT
  s.city,
  SUM(o.gmv) AS gross_gmv,
  COALESCE(SUM(r.refunded_gmv), 0) AS refunded_gmv,
  SUM(o.gmv) - COALESCE(SUM(r.refunded_gmv), 0) AS net_gmv,
  RANK() OVER (ORDER BY SUM(o.gmv) - COALESCE(SUM(r.refunded_gmv), 0) DESC) AS city_rank
FROM clean_delivered_orders o
LEFT JOIN clean_refunds r ON o.order_id = r.base_order_id
JOIN stores s ON o.store_id = s.store_id
WHERE o.created_at_ist >= '2026-09-28 00:00:00'
GROUP BY s.city
ORDER BY net_gmv DESC;

-- =============================================================================
-- Q3: Share of orders since launch that are night orders (%)
-- Verified Answer: 16.89% (29,343 / 173,726)
-- =============================================================================
SELECT
  COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3) AS night_orders,
  COUNT(*) AS total_orders,
  100.0 * COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3) / COUNT(*) AS night_share_pct
FROM clean_delivered_orders
WHERE created_at_ist >= '2026-09-28 00:00:00';

-- =============================================================================
-- Q4: Average order value (GMV) of night and day orders since launch
-- Verified Answer: Night ₹475.08 | Day ₹575.30
-- =============================================================================
SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS hour_band,
  AVG(gmv) AS aov_gmv
FROM clean_delivered_orders
WHERE created_at_ist >= '2026-09-28 00:00:00'
GROUP BY 1;

-- =============================================================================
-- Q5: On-time % (delivered <= promised minutes) for night and day since launch
-- Verified Answer: Night 80.31% | Day 66.58%
-- =============================================================================
SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS hour_band,
  100.0 * AVG(CASE WHEN delivered_minutes <= promised_minutes THEN 1.0 ELSE 0.0 END) AS on_time_pct
FROM clean_delivered_orders
WHERE created_at_ist >= '2026-09-28 00:00:00'
GROUP BY 1;

-- =============================================================================
-- Q6: Contribution margin per order (incl. zero-order store-nights)
-- Verified Answer: Night −₹21.52 | Day +₹97.17
-- Note: Includes 16 night-enabled stores * 56 nights * ₹2,300 = ₹20,60,800
-- =============================================================================
WITH order_cm AS (
  SELECT
    CASE WHEN EXTRACT(HOUR FROM o.created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS band,
    (0.22 * (o.gmv - o.discount) + o.delivery_fee) - c.rider_cost_per_order - 7.0 AS cm_pre_store
  FROM clean_delivered_orders o
  JOIN cost_rider_by_hour c ON EXTRACT(HOUR FROM o.created_at_ist) = c.hour
  WHERE o.created_at_ist >= '2026-09-28 00:00:00'
),
fixed_night AS (
  SELECT COUNT(*) * 56 * 2300.0 AS total_store_cost
  FROM stores
  WHERE night_enabled = TRUE
)
SELECT
  o.band,
  (SUM(o.cm_pre_store) - CASE WHEN o.band = 'night' THEN MAX(f.total_store_cost) ELSE 0 END) / COUNT(*) AS cm_per_order
FROM order_cm o
CROSS JOIN fixed_night f
GROUP BY o.band;

-- =============================================================================
-- Q7: City with the most negative contribution margin per night order
-- Verified Answer: Hyderabad (−₹52.14 / order)
-- =============================================================================
WITH city_night_orders AS (
  SELECT
    s.city,
    COUNT(*) AS orders,
    SUM((0.22 * (o.gmv - o.discount) + o.delivery_fee) - c.rider_cost_per_order - 7.0) AS cm_pre_store
  FROM clean_delivered_orders o
  JOIN stores s ON o.store_id = s.store_id
  JOIN cost_rider_by_hour c ON EXTRACT(HOUR FROM o.created_at_ist) = c.hour
  WHERE o.created_at_ist >= '2026-09-28 00:00:00'
    AND EXTRACT(HOUR FROM o.created_at_ist) BETWEEN 0 AND 3
  GROUP BY s.city
),
city_store_cost AS (
  SELECT city, COUNT(*) * 56 * 2300.0 AS store_cost
  FROM stores
  WHERE night_enabled = TRUE
  GROUP BY city
)
SELECT
  o.city,
  (o.cm_pre_store - f.store_cost) / o.orders AS cm_per_night_order
FROM city_night_orders o
JOIN city_store_cost f ON o.city = f.city
ORDER BY cm_per_night_order ASC
LIMIT 1;

-- =============================================================================
-- Q8: Night repeat rate (% of night customers with >= 2 night orders)
-- Verified Answer: 85.72%
-- =============================================================================
WITH user_night AS (
  SELECT customer_id, COUNT(*) AS n_orders
  FROM clean_delivered_orders
  WHERE created_at_ist >= '2026-09-28 00:00:00'
    AND EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3
  GROUP BY customer_id
)
SELECT 100.0 * COUNT(*) FILTER (WHERE n_orders >= 2) / COUNT(*) AS night_repeat_rate_pct
FROM user_night;

-- =============================================================================
-- Q9: Refund rate (refunded GMV as % of GMV) for night and day since launch
-- Verified Answer: Night 2.72% | Day 1.81%
-- =============================================================================
SELECT
  CASE WHEN EXTRACT(HOUR FROM o.created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS hour_band,
  100.0 * COALESCE(SUM(r.refunded_gmv), 0) / SUM(o.gmv) AS refund_rate_pct
FROM clean_delivered_orders o
LEFT JOIN clean_refunds r ON o.order_id = r.base_order_id
WHERE o.created_at_ist >= '2026-09-28 00:00:00'
GROUP BY 1;

-- =============================================================================
-- Q10: Duplicate order rows removed
-- Verified Answer: 3,702 (3,477 DELIVERED + 123 REFUNDED + 102 CANCELLED)
-- =============================================================================
SELECT COUNT(*) - COUNT(DISTINCT order_id) AS duplicate_rows_removed
FROM orders;

-- =============================================================================
-- Q11: Raw rows stamped in UTC
-- Verified Answer: 102,224
-- =============================================================================
SELECT COUNT(*) AS raw_utc_rows
FROM orders
WHERE source_system = 'legacy_pos' OR created_at LIKE '%Z';

-- =============================================================================
-- Q12: Experiment night orders per assigned user (free_delivery vs control) & % lift
-- Verified Answer: free_delivery 0.7467 | control 0.6501 | +14.86% lift
-- =============================================================================
WITH user_night AS (
  SELECT customer_id, COUNT(*) AS night_orders
  FROM clean_delivered_orders
  WHERE created_at_ist >= '2026-09-28 00:00:00'
    AND EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3
  GROUP BY customer_id
),
grp AS (
  SELECT
    e.experiment_group,
    COUNT(*) AS assigned_users,
    COALESCE(SUM(u.night_orders), 0) AS night_orders,
    AVG(COALESCE(u.night_orders, 0)::float) AS orders_per_user
  FROM experiment_assignment e
  LEFT JOIN user_night u ON e.customer_id = u.customer_id
  GROUP BY e.experiment_group
)
SELECT
  *,
  100.0 * (orders_per_user / LAG(orders_per_user) OVER (ORDER BY experiment_group) - 1) AS pct_lift
FROM grp;
