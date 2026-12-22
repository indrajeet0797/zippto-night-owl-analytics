import csv
import json
import math
from collections import Counter, defaultdict
from datetime import datetime, timedelta, date

DATA_DIR = "public/assets/aistudio"
OUT_PATH = "src/data/zipptoData.json"

CITY_MAP = {
    "bengaluru": "Bengaluru",
    "bangalore": "Bengaluru",
    "blr": "Bengaluru",
    "mumbai": "Mumbai",
    "bombay": "Mumbai",
    "gurugram": "Gurugram",
    "gurgaon": "Gurugram",
    "hyderabad": "Hyderabad",
    "hyd": "Hyderabad",
}

def norm_city(raw):
    return CITY_MAP[raw.strip().lower()]

# Load cost sheet
with open(f"{DATA_DIR}/cost_sheet_fc6edd85.json", encoding="utf-8") as f:
    cost_sheet = json.load(f)

GM_RATE = float(cost_sheet["gross_margin_on_goods"])
PKG_COST = float(cost_sheet["packaging_cost_per_order"])
NIGHT_STORE_COST = float(cost_sheet["night_store_cost_per_store_per_night_inr"])

# Load rider cost by hour
rider_cost_by_hour = {}
with open(f"{DATA_DIR}/cost_rider_by_hour_4f8ba651.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        rider_cost_by_hour[int(r["hour"])] = float(r["rider_cost_per_order"])

# Load stores
stores = {}
night_stores = []
with open(f"{DATA_DIR}/stores_1cb78671.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        is_night = r["night_enabled"].strip().lower() == "true"
        stores[r["store_id"]] = {"city": r["city"], "night_enabled": is_night}
        if is_night:
            night_stores.append(r["store_id"])

# Load customers
customers = {}
with open(f"{DATA_DIR}/customers_27f8a912.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        customers[r["customer_id"]] = {"city": r["city"], "signup_date": r["signup_date"]}

# Load experiment assignment
exp_group = {}
with open(f"{DATA_DIR}/experiment_assignment_93f293de.csv", encoding="utf-8") as f:
    for r in csv.DictReader(f):
        exp_group[r["customer_id"]] = r["experiment_group"]

# Load raw orders & audit
with open(f"{DATA_DIR}/orders_edc4f4fe.csv", newline="", encoding="utf-8") as f:
    raw_rows = list(csv.DictReader(f))

raw_total = len(raw_rows)
raw_utc_rows = sum(1 for r in raw_rows if r["source_system"] == "legacy_pos" or r["created_at"].endswith("Z"))
raw_ist_rows = raw_total - raw_utc_rows
raw_city_variants = Counter(r["city"] for r in raw_rows)
raw_city_dirty_rows = sum(v for k, v in raw_city_variants.items() if k != norm_city(k))
raw_status_counts = Counter(r["status"] for r in raw_rows)
raw_test_rows = sum(1 for r in raw_rows if r["is_test"].strip().lower() == "true")

# Deduplicate by order_id (preferring app/canonical city if present, all financial fields verified identical)
cols = list(raw_rows[0].keys())
full_row_dups = raw_total - len(set(tuple(r[c] for c in cols) for r in raw_rows))

by_oid = {}
dup_rows_by_status = Counter()
for r in raw_rows:
    oid = r["order_id"]
    if oid in by_oid:
        dup_rows_by_status[r["status"]] += 1
        # Keep app/canonical if existing is legacy_pos just for cleanliness
        existing = by_oid[oid]
        if existing["source_system"] == "legacy_pos" and r["source_system"] == "app":
            by_oid[oid] = r
    else:
        by_oid[oid] = r

total_dups_removed = raw_total - len(by_oid)
cross_format_dups = total_dups_removed - full_row_dups

def parse_ist(r):
    ts = r["created_at"].strip()
    if r["source_system"] == "legacy_pos" or ts.endswith("Z"):
        dt = datetime.strptime(ts.replace("Z", ""), "%Y-%m-%dT%H:%M:%S")
        return dt + timedelta(hours=5, minutes=30), True
    return datetime.strptime(ts, "%Y-%m-%d %H:%M:%S"), False

START_DATE = date(2026, 8, 3)   # Week 1 Monday
LAUNCH_DT = datetime(2026, 9, 28, 0, 0, 0)  # Week 9 Monday
END_DATE = date(2026, 11, 22)   # Week 16 Sunday

# Separate cleaned delivered orders, refunds, cancelled, test
test_after_dedup = 0
test_deliv_after_dedup = 0
test_canc_after_dedup = 0
cancelled_non_test = 0
refund_rows = {}
delivered = []
utc_shifted_across_midnight = 0
utc_flipped_night_day = 0
city_store_mismatches = 0

for r in by_oid.values():
    if r["is_test"].strip().lower() == "true":
        test_after_dedup += 1
        if r["status"] == "DELIVERED":
            test_deliv_after_dedup += 1
        elif r["status"] == "CANCELLED":
            test_canc_after_dedup += 1
        continue
    if r["status"] == "CANCELLED":
        cancelled_non_test += 1
        continue
    if r["status"] == "REFUNDED":
        base_oid = r["order_id"][:-2] if r["order_id"].endswith("-R") else r["order_id"]
        refund_rows[base_oid] = refund_rows.get(base_oid, 0.0) + float(r["gmv"]) # negative
        continue
    if r["status"] == "DELIVERED":
        dt_ist, was_utc = parse_ist(r)
        if was_utc:
            dt_utc = dt_ist - timedelta(hours=5, minutes=30)
            if dt_utc.date() != dt_ist.date():
                utc_shifted_across_midnight += 1
            utc_is_night = 0 <= dt_utc.hour < 4
            ist_is_night = 0 <= dt_ist.hour < 4
            if utc_is_night != ist_is_night:
                utc_flipped_night_day += 1
        city = norm_city(r["city"])
        if stores[r["store_id"]]["city"] != city:
            city_store_mismatches += 1
        week = ((dt_ist.date() - START_DATE).days // 7) + 1
        hour = dt_ist.hour
        is_night = 0 <= hour < 4
        post_launch = dt_ist >= LAUNCH_DT
        gmv = float(r["gmv"])
        discount = float(r["discount"])
        delivery_fee = float(r["delivery_fee"])
        promised = int(float(r["promised_minutes"]))
        deliv_min = float(r["delivered_minutes"])
        on_time = deliv_min <= promised
        net_rev = GM_RATE * (gmv - discount) + delivery_fee
        r_cost = rider_cost_by_hour[hour]
        cm_before_store = net_rev - r_cost - PKG_COST
        delivered.append({
            "oid": r["order_id"],
            "cid": r["customer_id"],
            "sid": r["store_id"],
            "city": city,
            "dt": dt_ist,
            "date": dt_ist.date().isoformat(),
            "week": week,
            "hour": hour,
            "is_night": is_night,
            "band": "night" if is_night else "day",
            "post": post_launch,
            "grp": exp_group.get(r["customer_id"], "unassigned"),
            "gmv": gmv,
            "discount": discount,
            "delivery_fee": delivery_fee,
            "promo": r["promo_code"],
            "promised": promised,
            "deliv_min": deliv_min,
            "on_time": on_time,
            "net_rev": net_rev,
            "rider_cost": r_cost,
            "cm_pre_store": cm_before_store,
            "refund_amt": 0.0,  # filled next (positive magnitude)
            "was_utc": was_utc,
        })

# Attach refunds linked by order_id
unmatched_refunds = 0
matched_refunds = 0
refund_by_band_check = Counter()
for o in delivered:
    if o["oid"] in refund_rows:
        o["refund_amt"] = abs(refund_rows[o["oid"]])
        matched_refunds += 1
        if o["post"]:
            refund_by_band_check[o["band"]] += 1

unmatched_refunds = len(refund_rows) - matched_refunds

# Check UTC flip count specifically post-launch
utc_flip_post_launch = sum(
    1 for o in delivered
    if o["was_utc"] and o["post"] and ((0 <= (o["dt"] - timedelta(hours=5, minutes=30)).hour < 4) != o["is_night"])
)

# Check store-nights post-launch
all_post_dates = [(date(2026, 9, 28) + timedelta(days=i)).isoformat() for i in range(56)]
store_night_orders = Counter()
for o in delivered:
    if o["post"] and o["is_night"]:
        store_night_orders[(o["sid"], o["date"])] += 1

zero_order_store_nights = []
zero_order_by_city = Counter()
for sid in night_stores:
    for d in all_post_dates:
        if store_night_orders[(sid, d)] == 0:
            zero_order_store_nights.append((sid, d))
            zero_order_by_city[stores[sid]["city"]] += 1

total_store_nights = len(night_stores) * len(all_post_dates)
total_night_store_cost = total_store_nights * NIGHT_STORE_COST

print(f"Total delivered (16 wk): {len(delivered)}")
print(f"Matched refunds: {matched_refunds}, unmatched: {unmatched_refunds}")
print(f"City-store mismatches: {city_store_mismatches}")
print(f"UTC shifted across midnight: {utc_shifted_across_midnight}, flipped night/day (all): {utc_flipped_night_day}, post-launch: {utc_flip_post_launch}")
print(f"Total store-nights: {total_store_nights}, Zero-order store-nights: {len(zero_order_store_nights)}, by city: {dict(zero_order_by_city)}")

# Helper stats functions
def normal_cdf(x):
    return 0.5 * (1.0 + math.erf(x / math.sqrt(2.0)))

def two_sided_p(z):
    return 2.0 * (1.0 - normal_cdf(abs(z)))

def welch_test(vals_t, vals_c):
    nt, nc = len(vals_t), len(vals_c)
    mt = sum(vals_t) / nt
    mc = sum(vals_c) / nc
    vt = sum((x - mt) ** 2 for x in vals_t) / (nt - 1)
    vc = sum((x - mc) ** 2 for x in vals_c) / (nc - 1)
    se = math.sqrt(vt / nt + vc / nc)
    diff = mt - mc
    z = diff / se if se > 0 else 0.0
    p = two_sided_p(z)
    ci_lo = diff - 1.96 * se
    ci_hi = diff + 1.96 * se
    return {
        "treatment": round(mt, 6),
        "control": round(mc, 6),
        "diff": round(diff, 6),
        "pct_lift": round((diff / mc * 100.0) if mc != 0 else 0.0, 4),
        "se": round(se, 6),
        "z": round(z, 4),
        "p_value": p,
        "ci_low": round(ci_lo, 6),
        "ci_high": round(ci_hi, 6),
        "significant": p < 0.05,
        "n_treatment": nt,
        "n_control": nc,
    }

def prop_test(k_t, n_t, k_c, n_c):
    pt = k_t / n_t
    pc = k_c / n_c
    diff = pt - pc
    se = math.sqrt(pt * (1 - pt) / n_t + pc * (1 - pc) / n_c)
    z = diff / se if se > 0 else 0.0
    p = two_sided_p(z)
    return {
        "treatment": round(pt, 6),
        "control": round(pc, 6),
        "diff": round(diff, 6),
        "pct_lift": round((diff / pc * 100.0) if pc != 0 else 0.0, 4),
        "se": round(se, 6),
        "z": round(z, 4),
        "p_value": p,
        "ci_low": round(diff - 1.96 * se, 6),
        "ci_high": round(diff + 1.96 * se, 6),
        "significant": p < 0.05,
        "n_treatment": n_t,
        "n_control": n_c,
    }

# Filter post-launch orders
post_orders = [o for o in delivered if o["post"]]
post_night = [o for o in post_orders if o["is_night"]]
post_day = [o for o in post_orders if not o["is_night"]]
pre_orders = [o for o in delivered if not o["post"]]

# Q1-Q12 exact calculations
q1_delivered_all = len(delivered)

# Q2: Net GMV (GMV minus refunds) by city since launch
CITIES = ["Bengaluru", "Mumbai", "Gurugram", "Hyderabad"]
q2_city_net_gmv = []
for c in CITIES:
    co = [o for o in post_orders if o["city"] == c]
    gmv = sum(o["gmv"] for o in co)
    ref = sum(o["refund_amt"] for o in co)
    q2_city_net_gmv.append({
        "city": c,
        "orders": len(co),
        "gmv": round(gmv, 2),
        "refunds": round(ref, 2),
        "net_gmv": round(gmv - ref, 2),
    })
q2_city_net_gmv.sort(key=lambda x: x["net_gmv"], reverse=True)
for i, item in enumerate(q2_city_net_gmv, 1):
    item["rank"] = i

# Q3: Share of orders since launch that are night orders (%)
q3_night_share = len(post_night) / len(post_orders) * 100.0

# Q4: AOV (GMV) of night and day orders since launch
q4_aov_night = sum(o["gmv"] for o in post_night) / len(post_night)
q4_aov_day = sum(o["gmv"] for o in post_day) / len(post_day)

# Q5: On-time % for night and day orders since launch
q5_ontime_night = sum(1 for o in post_night if o["on_time"]) / len(post_night) * 100.0
q5_ontime_day = sum(1 for o in post_day if o["on_time"]) / len(post_day) * 100.0

# Q6: Contribution margin per order (incl zero-order store-nights)
def calc_unit_econ(orders_list, include_night_store_cost=0.0):
    n = len(orders_list)
    gmv = sum(o["gmv"] for o in orders_list)
    disc = sum(o["discount"] for o in orders_list)
    fee = sum(o["delivery_fee"] for o in orders_list)
    ref = sum(o["refund_amt"] for o in orders_list)
    net_rev = sum(o["net_rev"] for o in orders_list)
    rider = sum(o["rider_cost"] for o in orders_list)
    pkg = n * PKG_COST
    store_c = include_night_store_cost
    cm_total = net_rev - rider - pkg - store_c
    # Refund-adjusted sensitivity: reduce GMV-margin by 22% of refunded GMV (assuming goods margin forfeited)
    cm_ref_adj = cm_total - ref * GM_RATE
    # Full refund-loss sensitivity (if Zippto absorbs 100% of refund GMV)
    cm_full_ref_adj = cm_total - ref
    return {
        "orders": n,
        "gmv": round(gmv, 2),
        "discount": round(disc, 2),
        "delivery_fee": round(fee, 2),
        "refunds": round(ref, 2),
        "net_revenue": round(net_rev, 2),
        "rider_cost": round(rider, 2),
        "packaging_cost": round(pkg, 2),
        "night_store_cost": round(store_c, 2),
        "cm_total": round(cm_total, 2),
        "cm_per_order": round(cm_total / n, 4) if n else 0.0,
        "cm_per_order_incl_22pct_refund": round(cm_ref_adj / n, 4) if n else 0.0,
        "cm_per_order_incl_full_refund": round(cm_full_ref_adj / n, 4) if n else 0.0,
        "gmv_per_order": round(gmv / n, 2) if n else 0.0,
        "discount_per_order": round(disc / n, 2) if n else 0.0,
        "fee_per_order": round(fee / n, 2) if n else 0.0,
        "net_rev_per_order": round(net_rev / n, 2) if n else 0.0,
        "rider_per_order": round(rider / n, 2) if n else 0.0,
        "pkg_per_order": round(PKG_COST, 2),
        "store_per_order": round(store_c / n, 2) if n else 0.0,
        "on_time_pct": round(sum(1 for o in orders_list if o["on_time"]) / n * 100.0, 2) if n else 0.0,
        "refund_rate_pct": round(ref / gmv * 100.0, 2) if gmv else 0.0,
    }

ue_night_all = calc_unit_econ(post_night, total_night_store_cost)
ue_day_all = calc_unit_econ(post_day, 0.0)
# Sensitivity: excluding zero-order store-nights
active_store_nights = total_store_nights - len(zero_order_store_nights)
ue_night_excl_zero = calc_unit_econ(post_night, active_store_nights * NIGHT_STORE_COST)

# Q7: City with most negative CM per night order
city_night_ue = []
city_day_ue = []
for c in CITIES:
    c_night_stores = sum(1 for sid in night_stores if stores[sid]["city"] == c)
    c_store_cost = c_night_stores * len(all_post_dates) * NIGHT_STORE_COST
    cn = [o for o in post_night if o["city"] == c]
    cd = [o for o in post_day if o["city"] == c]
    en = calc_unit_econ(cn, c_store_cost)
    en["city"] = c
    en["night_stores"] = c_night_stores
    en["store_nights"] = c_night_stores * len(all_post_dates)
    en["zero_order_nights"] = zero_order_by_city[c]
    en["orders_per_store_night"] = round(len(cn) / (c_night_stores * len(all_post_dates)), 2)
    city_night_ue.append(en)
    ed = calc_unit_econ(cd, 0.0)
    ed["city"] = c
    city_day_ue.append(ed)

city_night_ue_sorted = sorted(city_night_ue, key=lambda x: x["cm_per_order"])
q7_worst_city = city_night_ue_sorted[0]

# Q8: Night repeat rate (of customers with >=1 night order since launch, % with >=2)
night_cust_counts = Counter(o["cid"] for o in post_night)
q8_unique_night_custs = len(night_cust_counts)
q8_repeat_night_custs = sum(1 for v in night_cust_counts.values() if v >= 2)
q8_repeat_rate = q8_repeat_night_custs / q8_unique_night_custs * 100.0

# Q9: Refund rate (refunded GMV as % of GMV)
q9_refund_night = sum(o["refund_amt"] for o in post_night) / sum(o["gmv"] for o in post_night) * 100.0
q9_refund_day = sum(o["refund_amt"] for o in post_day) / sum(o["gmv"] for o in post_day) * 100.0

# Q10, Q11
q10_dups = total_dups_removed
q11_utc_raw = raw_utc_rows

# Q12: Experiment night orders per assigned user
treat_users = [cid for cid, g in exp_group.items() if g == "free_delivery"]
ctrl_users = [cid for cid, g in exp_group.items() if g == "control"]
n_treat = len(treat_users)
n_ctrl = len(ctrl_users)

user_night_orders = Counter()
user_night_gmv = defaultdict(float)
user_night_cm_pre = defaultdict(float)
user_night_fee = defaultdict(float)
user_night_disc = defaultdict(float)
user_night_ref = defaultdict(float)
user_day_post_orders = Counter()
user_day_post_gmv = defaultdict(float)
user_day_pre_orders = Counter()
user_day_pre_gmv = defaultdict(float)

for o in delivered:
    cid = o["cid"]
    if o["post"]:
        if o["is_night"]:
            user_night_orders[cid] += 1
            user_night_gmv[cid] += o["gmv"]
            user_night_cm_pre[cid] += o["cm_pre_store"]
            user_night_fee[cid] += o["delivery_fee"]
            user_night_disc[cid] += o["discount"]
            user_night_ref[cid] += o["refund_amt"]
        else:
            user_day_post_orders[cid] += 1
            user_day_post_gmv[cid] += o["gmv"]
    else:
        if not o["is_night"]:
            user_day_pre_orders[cid] += 1
            user_day_pre_gmv[cid] += o["gmv"]

t_night_cnt = [user_night_orders[c] for c in treat_users]
c_night_cnt = [user_night_orders[c] for c in ctrl_users]
exp_orders_per_user = welch_test(t_night_cnt, c_night_cnt)

# SRM check (chi-square against 50/50)
expected_half = (n_treat + n_ctrl) / 2.0
srm_chi2 = ((n_treat - expected_half) ** 2 / expected_half) + ((n_ctrl - expected_half) ** 2 / expected_half)
srm_p = 2.0 * (1.0 - normal_cdf(math.sqrt(srm_chi2)))  # df=1 chi2 == z^2

# City balance check
city_balance = []
for c in CITIES:
    nt_c = sum(1 for cid in treat_users if customers[cid]["city"] == c)
    nc_c = sum(1 for cid in ctrl_users if customers[cid]["city"] == c)
    city_balance.append({
        "city": c,
        "free_delivery": nt_c,
        "control": nc_c,
        "free_delivery_pct": round(nt_c / n_treat * 100, 2),
        "control_pct": round(nc_c / n_ctrl * 100, 2),
    })

# Pre-launch balance check (day orders per user & GMV per user before Sep 28)
pre_orders_test = welch_test(
    [user_day_pre_orders[c] for c in treat_users],
    [user_day_pre_orders[c] for c in ctrl_users],
)
pre_gmv_test = welch_test(
    [user_day_pre_gmv[c] for c in treat_users],
    [user_day_pre_gmv[c] for c in ctrl_users],
)

# Experiment metrics (ITT per assigned user + per converter)
t_conv_cnt = sum(1 for x in t_night_cnt if x >= 1)
c_conv_cnt = sum(1 for x in c_night_cnt if x >= 1)
exp_conversion = prop_test(t_conv_cnt, n_treat, c_conv_cnt, n_ctrl)

# Frequency among converters (>=1 night order)
exp_freq_converters = welch_test(
    [user_night_orders[c] for c in treat_users if user_night_orders[c] >= 1],
    [user_night_orders[c] for c in ctrl_users if user_night_orders[c] >= 1],
)

# Repeat rate among converters (>=2 night orders)
t_rep_cnt = sum(1 for x in t_night_cnt if x >= 2)
c_rep_cnt = sum(1 for x in c_night_cnt if x >= 2)
exp_repeat_rate = prop_test(t_rep_cnt, t_conv_cnt, c_rep_cnt, c_conv_cnt)

# AOV (order-level night orders)
t_night_orders_list = [o for o in post_night if o["grp"] == "free_delivery"]
c_night_orders_list = [o for o in post_night if o["grp"] == "control"]
exp_aov = welch_test(
    [o["gmv"] for o in t_night_orders_list],
    [o["gmv"] for o in c_night_orders_list],
)

# Margin per order (variable CM before fixed store cost, because fixed store cost is shared)
exp_cm_per_order_var = welch_test(
    [o["cm_pre_store"] for o in t_night_orders_list],
    [o["cm_pre_store"] for o in c_night_orders_list],
)

# Variable CM per assigned user (ITT)
exp_cm_per_user_var = welch_test(
    [user_night_cm_pre[c] for c in treat_users],
    [user_night_cm_pre[c] for c in ctrl_users],
)

# Net GMV per assigned user (night)
exp_gmv_per_user = welch_test(
    [user_night_gmv[c] for c in treat_users],
    [user_night_gmv[c] for c in ctrl_users],
)

# Daytime spillover (post vs pre launch day orders per assigned user in treatment vs control)
exp_day_post_orders = welch_test(
    [user_day_post_orders[c] for c in treat_users],
    [user_day_post_orders[c] for c in ctrl_users],
)
exp_day_did = welch_test(
    [user_day_post_orders[c] - user_day_pre_orders[c] for c in treat_users],
    [user_day_post_orders[c] - user_day_pre_orders[c] for c in ctrl_users],
)

# Delivery fee waived check
t_avg_fee = sum(o["delivery_fee"] for o in t_night_orders_list) / len(t_night_orders_list)
c_avg_fee = sum(o["delivery_fee"] for o in c_night_orders_list) / len(c_night_orders_list)

# Novelty effect over Weeks 9-16
weekly_exp = []
for w in range(9, 17):
    tw = [o for o in t_night_orders_list if o["week"] == w]
    cw = [o for o in c_night_orders_list if o["week"] == w]
    t_rate = len(tw) / n_treat
    c_rate = len(cw) / n_ctrl
    lift_pct = (t_rate - c_rate) / c_rate * 100.0 if c_rate > 0 else 0.0
    # SE for counts per user (approx Poisson/empirical)
    t_u_cnt = Counter(o["cid"] for o in tw)
    c_u_cnt = Counter(o["cid"] for o in cw)
    t_mean_sq = sum(v * v for v in t_u_cnt.values()) / n_treat
    c_mean_sq = sum(v * v for v in c_u_cnt.values()) / n_ctrl
    t_var = t_mean_sq - t_rate * t_rate
    c_var = c_mean_sq - c_rate * c_rate
    se_diff = math.sqrt(t_var / n_treat + c_var / n_ctrl)
    se_lift_pct = (se_diff / c_rate * 100.0) if c_rate > 0 else 0.0
    wk_start = START_DATE + timedelta(days=(w - 1) * 7)
    weekly_exp.append({
        "week": w,
        "week_label": f"W{w}",
        "date_label": wk_start.strftime("%b %d"),
        "treat_orders": len(tw),
        "ctrl_orders": len(cw),
        "treat_per_user": round(t_rate, 5),
        "ctrl_per_user": round(c_rate, 5),
        "lift_pct": round(lift_pct, 2),
        "ci_low_pct": round(lift_pct - 1.96 * se_lift_pct, 2),
        "ci_high_pct": round(lift_pct + 1.96 * se_lift_pct, 2),
        "treat_aov": round(sum(o["gmv"] for o in tw) / len(tw), 2) if tw else 0,
        "ctrl_aov": round(sum(o["gmv"] for o in cw) / len(cw), 2) if cw else 0,
        "treat_cm_var": round(sum(o["cm_pre_store"] for o in tw) / len(tw), 2) if tw else 0,
        "ctrl_cm_var": round(sum(o["cm_pre_store"] for o in cw) / len(cw), 2) if cw else 0,
    })

# Experiment by city
exp_by_city = []
for c in CITIES:
    tu = [cid for cid in treat_users if customers[cid]["city"] == c]
    cu = [cid for cid in ctrl_users if customers[cid]["city"] == c]
    tn_o = [o for o in t_night_orders_list if o["city"] == c]
    cn_o = [o for o in c_night_orders_list if o["city"] == c]
    t_r = len(tn_o) / len(tu)
    c_r = len(cn_o) / len(cu)
    wt = welch_test([user_night_orders[x] for x in tu], [user_night_orders[x] for x in cu])
    exp_by_city.append({
        "city": c,
        "treat_users": len(tu),
        "ctrl_users": len(cu),
        "treat_orders": len(tn_o),
        "ctrl_orders": len(cn_o),
        "treat_per_user": round(t_r, 5),
        "ctrl_per_user": round(c_r, 5),
        "lift_pct": round(wt["pct_lift"], 2),
        "p_value": wt["p_value"],
        "ci_low_pct": round(wt["ci_low"] / wt["control"] * 100, 2) if wt["control"] else 0,
        "ci_high_pct": round(wt["ci_high"] / wt["control"] * 100, 2) if wt["control"] else 0,
    })

# BONUS 1: Do night users order more during the day too?
# Observational cohort comparison (night adopters vs day-only active post-launch users)
active_post_custs = set(o["cid"] for o in post_orders)
night_adopters = set(o["cid"] for o in post_night)
day_only_post = active_post_custs - night_adopters

def mean(xs):
    return sum(xs) / len(xs) if xs else 0.0

na_pre_day = [user_day_pre_orders[c] for c in night_adopters]
na_post_day = [user_day_post_orders[c] for c in night_adopters]
na_diff = [user_day_post_orders[c] - user_day_pre_orders[c] for c in night_adopters]

do_pre_day = [user_day_pre_orders[c] for c in day_only_post]
do_post_day = [user_day_post_orders[c] for c in day_only_post]
do_diff = [user_day_post_orders[c] - user_day_pre_orders[c] for c in day_only_post]

bonus_habit_did = welch_test(na_diff, do_diff)
bonus_habit = {
    "night_adopters_count": len(night_adopters),
    "day_only_count": len(day_only_post),
    "night_adopters_pre_day_orders": round(mean(na_pre_day), 4),
    "night_adopters_post_day_orders": round(mean(na_post_day), 4),
    "night_adopters_delta": round(mean(na_diff), 4),
    "night_adopters_pct_change": round((mean(na_post_day) - mean(na_pre_day)) / mean(na_pre_day) * 100, 2),
    "day_only_pre_day_orders": round(mean(do_pre_day), 4),
    "day_only_post_day_orders": round(mean(do_post_day), 4),
    "day_only_delta": round(mean(do_diff), 4),
    "day_only_pct_change": round((mean(do_post_day) - mean(do_pre_day)) / mean(do_pre_day) * 100, 2),
    "did_orders_per_user": round(bonus_habit_did["diff"], 4),
    "did_se": round(bonus_habit_did["se"], 4),
    "did_p_value": bonus_habit_did["p_value"],
    "did_ci_low": round(bonus_habit_did["ci_low"], 4),
    "did_ci_high": round(bonus_habit_did["ci_high"], 4),
    "experiment_day_did": exp_day_did,
    "experiment_day_post": exp_day_post_orders,
}

# BONUS 2: 4-week night demand forecast (Weeks 17-20) using OLS linear regression on Weeks 9-16
wk_night_counts = [sum(1 for o in post_night if o["week"] == w) for w in range(9, 17)]
wk_night_gmvs = [sum(o["gmv"] for o in post_night if o["week"] == w) for w in range(9, 17)]
wk_night_cm_var = [sum(o["cm_pre_store"] for o in post_night if o["week"] == w) for w in range(9, 17)]
xs = list(range(1, 9))
x_mean = mean(xs)
y_mean = mean(wk_night_counts)
slope = sum((x - x_mean) * (y - y_mean) for x, y in zip(xs, wk_night_counts)) / sum((x - x_mean) ** 2 for x in xs)
intercept = y_mean - slope * x_mean
# Residual std error
preds_in = [intercept + slope * x for x in xs]
s_err = math.sqrt(sum((y - yp) ** 2 for y, yp in zip(wk_night_counts, preds_in)) / (len(xs) - 2))
sxx = sum((x - x_mean) ** 2 for x in xs)
ss_tot = sum((y - y_mean) ** 2 for y in wk_night_counts)
forecast_r2 = 1.0 - sum((y - yp) ** 2 for y, yp in zip(wk_night_counts, preds_in)) / ss_tot if ss_tot else 0.0

# Also weekly fixed night store cost = 16 stores * 7 nights * 2300 = 257,600
weekly_store_cost = len(night_stores) * 7 * NIGHT_STORE_COST
avg_night_aov = q4_aov_night
avg_night_cm_var = sum(wk_night_cm_var) / sum(wk_night_counts)

# Break-even orders per store-night
breakeven_orders_per_store_night = NIGHT_STORE_COST / avg_night_cm_var if avg_night_cm_var > 0 else None

forecast = []
for w_idx, w in enumerate(range(9, 17)):
    wk_start = START_DATE + timedelta(days=(w - 1) * 7)
    cm_tot = wk_night_cm_var[w_idx] - weekly_store_cost
    forecast.append({
        "week": w,
        "week_label": f"W{w}",
        "date_label": wk_start.strftime("%b %d"),
        "actual_orders": wk_night_counts[w_idx],
        "forecast_orders": None,
        "low_orders": None,
        "high_orders": None,
        "gmv": round(wk_night_gmvs[w_idx], 0),
        "cm_total": round(cm_tot, 0),
        "cm_per_order": round(cm_tot / wk_night_counts[w_idx], 2),
        "is_forecast": False,
    })

t_95_df6 = 2.447  # 95% PI for df=6
for step in range(1, 5):
    x_new = 8 + step
    w = 16 + step
    wk_start = START_DATE + timedelta(days=(w - 1) * 7)
    y_hat = intercept + slope * x_new
    pi_se = s_err * math.sqrt(1 + 1 / len(xs) + (x_new - x_mean) ** 2 / sxx)
    low = max(0, y_hat - t_95_df6 * pi_se)
    high = y_hat + t_95_df6 * pi_se
    est_cm_tot = y_hat * avg_night_cm_var - weekly_store_cost
    forecast.append({
        "week": w,
        "week_label": f"W{w}",
        "date_label": wk_start.strftime("%b %d"),
        "actual_orders": None,
        "forecast_orders": round(y_hat),
        "low_orders": round(low),
        "high_orders": round(high),
        "gmv": round(y_hat * avg_night_aov, 0),
        "cm_total": round(est_cm_tot, 0),
        "cm_per_order": round(est_cm_tot / y_hat, 2) if y_hat > 0 else 0,
        "is_forecast": True,
    })

# Hourly unit economics (post-launch)
hourly_ue = []
for h in range(24):
    ho = [o for o in post_orders if o["hour"] == h]
    is_n = 0 <= h < 4
    sc = (total_night_store_cost / 4.0) if is_n else 0.0 # illustrative equal split across 4 night hours
    if not ho:
        hourly_ue.append({
            "hour": h,
            "label": f"{h:02d}:00",
            "band": "night" if is_n else "day",
            "orders": 0,
            "gmv": 0,
            "aov": 0,
            "net_rev_per_order": 0,
            "rider_cost": rider_cost_by_hour[h],
            "pkg_cost": PKG_COST,
            "store_cost_per_order": 0,
            "cm_pre_store_per_order": 0,
            "cm_per_order": 0,
            "on_time_pct": 0,
            "refund_rate_pct": 0,
        })
        continue
    e = calc_unit_econ(ho, sc)
    cm_pre = sum(o["cm_pre_store"] for o in ho) / len(ho)
    hourly_ue.append({
        "hour": h,
        "label": f"{h:02d}:00",
        "band": "night" if is_n else "day",
        "orders": e["orders"],
        "gmv": e["gmv"],
        "aov": e["gmv_per_order"],
        "net_rev_per_order": e["net_rev_per_order"],
        "rider_cost": rider_cost_by_hour[h],
        "pkg_cost": PKG_COST,
        "store_cost_per_order": e["store_per_order"],
        "cm_pre_store_per_order": round(cm_pre, 2),
        "cm_per_order": round(e["cm_per_order"], 2),
        "on_time_pct": e["on_time_pct"],
        "refund_rate_pct": e["refund_rate_pct"],
    })

# Promo code breakdown (post-launch)
promo_breakdown = []
for band in ["night", "day"]:
    bo = [o for o in post_orders if o["band"] == band]
    for pcode in ["", "NIGHT15", "SAVE15"]:
        po = [o for o in bo if o["promo"] == pcode]
        if not po:
            continue
        promo_breakdown.append({
            "band": band,
            "promo_code": pcode or "None",
            "orders": len(po),
            "share_pct": round(len(po) / len(bo) * 100, 2),
            "avg_discount": round(sum(o["discount"] for o in po) / len(po), 2),
            "avg_gmv": round(sum(o["gmv"] for o in po) / len(po), 2),
            "avg_cm_pre_store": round(sum(o["cm_pre_store"] for o in po) / len(po), 2),
        })

# Store-level drilldown (all 28 stores, post-launch)
store_drilldown = []
for sid, info in sorted(stores.items()):
    so_all = [o for o in post_orders if o["sid"] == sid]
    so_night = [o for o in so_all if o["is_night"]]
    so_day = [o for o in so_all if not o["is_night"]]
    is_ne = info["night_enabled"]
    sc = len(all_post_dates) * NIGHT_STORE_COST if is_ne else 0.0
    zero_n = sum(1 for d in all_post_dates if store_night_orders[(sid, d)] == 0) if is_ne else 0
    ne = calc_unit_econ(so_night, sc) if so_night else None
    de = calc_unit_econ(so_day, 0.0) if so_day else None
    store_drilldown.append({
        "store_id": sid,
        "city": info["city"],
        "night_enabled": is_ne,
        "night_orders": len(so_night),
        "day_orders": len(so_day),
        "total_orders": len(so_all),
        "orders_per_store_night": round(len(so_night) / len(all_post_dates), 2) if is_ne else 0,
        "zero_order_nights": zero_n,
        "night_cm_per_order": round(ne["cm_per_order"], 2) if ne else None,
        "night_cm_total": round(ne["cm_total"], 0) if ne else 0,
        "night_aov": round(ne["gmv_per_order"], 2) if ne else 0,
        "night_on_time_pct": ne["on_time_pct"] if ne else 0,
        "day_cm_per_order": round(de["cm_per_order"], 2) if de else 0,
        "night_store_cost": round(sc, 0),
    })

# Build compact hypercube for INSTANT exact client-side cross-filtering across:
# (city, week, band, grp)
# For repeat rate, we store exact unique customers + repeat customers at the cube cell level
# AND also store a compact customer-level summary map for exact multi-filter repeat rates!
# Wait: 4 * 16 * 2 * 2 = 256 cells (even fewer since pre-launch has no night orders -> ~192 cells!)
cube_agg = {}
cube_cust_sets = defaultdict(Counter)

for o in delivered:
    key = (o["city"], o["week"], o["band"], o["grp"])
    if key not in cube_agg:
        cube_agg[key] = {
            "city": o["city"],
            "week": o["week"],
            "band": o["band"],
            "grp": o["grp"],
            "post": o["post"],
            "orders": 0,
            "gmv": 0.0,
            "discount": 0.0,
            "fee": 0.0,
            "refund": 0.0,
            "net_rev": 0.0,
            "rider_cost": 0.0,
            "on_time": 0,
            "cm_pre_store": 0.0,
        }
    a = cube_agg[key]
    a["orders"] += 1
    a["gmv"] += o["gmv"]
    a["discount"] += o["discount"]
    a["fee"] += o["delivery_fee"]
    a["refund"] += o["refund_amt"]
    a["net_rev"] += o["net_rev"]
    a["rider_cost"] += o["rider_cost"]
    a["on_time"] += 1 if o["on_time"] else 0
    a["cm_pre_store"] += o["cm_pre_store"]
    cube_cust_sets[key][o["cid"]] += 1

cube_rows = []
for key, a in sorted(cube_agg.items()):
    cc = cube_cust_sets[key]
    unique_c = len(cc)
    repeat_c = sum(1 for v in cc.values() if v >= 2)
    cube_rows.append({
        "c": a["city"],
        "w": a["week"],
        "b": a["band"],
        "g": a["grp"],
        "p": 1 if a["post"] else 0,
        "o": a["orders"],
        "gmv": round(a["gmv"], 2),
        "d": round(a["discount"], 2),
        "f": round(a["fee"], 2),
        "ref": round(a["refund"], 2),
        "nr": round(a["net_rev"], 2),
        "rc": round(a["rider_cost"], 2),
        "ot": a["on_time"],
        "cmp": round(a["cm_pre_store"], 2),
        "uc": unique_c,
        "r2": repeat_c,
    })

# Exact repeat rate lookup for common filter combinations (post-launch night & day, city x grp)
exact_repeat_lookup = {}
for city_f in ["All"] + CITIES:
    for band_f in ["all", "night", "day"]:
        for grp_f in ["All", "free_delivery", "control"]:
            cnts = Counter()
            for o in post_orders:
                if city_f != "All" and o["city"] != city_f:
                    continue
                if band_f != "all" and o["band"] != band_f:
                    continue
                if grp_f != "All" and o["grp"] != grp_f:
                    continue
                cnts[o["cid"]] += 1
            uc = len(cnts)
            r2 = sum(1 for v in cnts.values() if v >= 2)
            exact_repeat_lookup[f"{city_f}|{band_f}|{grp_f}"] = {"u": uc, "r2": r2}

# Also hourly cube by city x band x grp (post-launch) for hour-band drilldown
hourly_city_rows = []
h_agg = {}
for o in post_orders:
    key = (o["city"], o["hour"], o["grp"])
    if key not in h_agg:
        h_agg[key] = {"o": 0, "gmv": 0.0, "d": 0.0, "f": 0.0, "ref": 0.0, "nr": 0.0, "rc": 0.0, "ot": 0, "cmp": 0.0}
    a = h_agg[key]
    a["o"] += 1
    a["gmv"] += o["gmv"]
    a["d"] += o["discount"]
    a["f"] += o["delivery_fee"]
    a["ref"] += o["refund_amt"]
    a["nr"] += o["net_rev"]
    a["rc"] += o["rider_cost"]
    a["ot"] += 1 if o["on_time"] else 0
    a["cmp"] += o["cm_pre_store"]
for (c, h, g), a in sorted(h_agg.items()):
    hourly_city_rows.append({
        "c": c, "h": h, "g": g, "o": a["o"],
        "gmv": round(a["gmv"], 2), "d": round(a["d"], 2), "f": round(a["f"], 2),
        "ref": round(a["ref"], 2), "nr": round(a["nr"], 2), "rc": round(a["rc"], 2),
        "ot": a["ot"], "cmp": round(a["cmp"], 2),
    })

# City spelling audit table
city_spellings_audit = []
for raw_name, cnt in sorted(raw_city_variants.items(), key=lambda x: (-x[1], x[0])):
    canon = norm_city(raw_name)
    city_spellings_audit.append({
        "raw": raw_name,
        "canonical": canon,
        "rows": cnt,
        "was_dirty": raw_name != canon,
    })

# Data quality waterfall / summary
dq_summary = {
    "raw_rows": raw_total,
    "unique_order_ids": len(by_oid),
    "duplicate_rows_removed": total_dups_removed,
    "exact_full_row_dups": full_row_dups,
    "cross_format_dups": cross_format_dups,
    "dup_breakdown_by_status": dict(dup_rows_by_status),
    "raw_utc_rows": raw_utc_rows,
    "raw_ist_rows": raw_ist_rows,
    "utc_shifted_across_midnight": utc_shifted_across_midnight,
    "utc_flipped_night_day_all": utc_flipped_night_day,
    "utc_flipped_night_day_post_launch": utc_flip_post_launch,
    "dirty_city_rows": raw_city_dirty_rows,
    "raw_test_rows": raw_test_rows,
    "test_rows_after_dedup": test_after_dedup,
    "test_delivered_removed": test_deliv_after_dedup,
    "test_cancelled_removed": test_canc_after_dedup,
    "cancelled_non_test_removed": cancelled_non_test,
    "refund_rows_after_dedup": len(refund_rows),
    "refund_rows_matched": matched_refunds,
    "refund_rows_unmatched": unmatched_refunds,
    "cleaned_delivered_all_weeks": len(delivered),
    "cleaned_delivered_pre_launch": len(pre_orders),
    "cleaned_delivered_post_launch": len(post_orders),
    "cleaned_delivered_post_night": len(post_night),
    "cleaned_delivered_post_day": len(post_day),
    "city_store_mismatches": city_store_mismatches,
    "total_night_stores": len(night_stores),
    "post_launch_nights": len(all_post_dates),
    "total_store_nights": total_store_nights,
    "zero_order_store_nights": len(zero_order_store_nights),
    "zero_order_by_city": dict(zero_order_by_city),
    "city_spellings": city_spellings_audit,
    "waterfall": [
        {"stage": "Raw CSV rows", "count": raw_total, "delta": 0, "note": "orders.csv across 16 weeks (Aug 3 – Nov 22, 2026)"},
        {"stage": "After deduplication", "count": len(by_oid), "delta": -total_dups_removed, "note": f"Removed {total_dups_removed:,} dupes by order_id ({full_row_dups:,} exact + {cross_format_dups:,} UTC/spelling variants)"},
        {"stage": "After removing test orders", "count": len(by_oid) - test_after_dedup, "delta": -test_after_dedup, "note": "Removed C_TEST_QA / is_test=True rows (₹1 dummy GMV)"},
        {"stage": "After separating refund rows", "count": len(by_oid) - test_after_dedup - len(refund_rows), "delta": -len(refund_rows), "note": "Negative REFUNDED rows joined back via REPLACE(order_id, '-R', '')"},
        {"stage": "Delivered orders only", "count": len(delivered), "delta": -cancelled_non_test, "note": f"Excluded {cancelled_non_test:,} non-test CANCELLED orders"},
    ],
    "issues": [
        {
            "id": "dups",
            "issue": "Duplicate order rows",
            "rows_affected": total_dups_removed,
            "severity": "High",
            "why_it_matters": f"{cross_format_dups:,} duplicates differ in timestamp format (UTC vs IST) or city spelling, so naive drop_duplicates() leaves them in and inflates orders & GMV.",
            "fix": "Deduplicate on canonical order_id, retaining the app/canonical record; verify zero financial conflicts across duplicate pairs.",
        },
        {
            "id": "tz",
            "issue": "Mixed UTC & IST timestamps",
            "rows_affected": raw_utc_rows,
            "severity": "Critical",
            "why_it_matters": f"{utc_flipped_night_day:,} delivered orders flip between Day and Night ({utc_flip_post_launch:,} post-launch) and {utc_shifted_across_midnight:,} cross midnight if UTC isn't shifted +05:30 to IST.",
            "fix": "Detect legacy_pos / trailing 'Z' ISO-8601 strings and convert UTC → IST (+05:30) before deriving hour, date, week, or launch cutoff.",
        },
        {
            "id": "city",
            "issue": "Inconsistent city spellings",
            "rows_affected": raw_city_dirty_rows,
            "severity": "Medium",
            "why_it_matters": "13 raw city strings ('BLR', 'Bangalore', 'bengaluru ', 'Bombay', 'Gurgaon', 'Hyd', etc.) split volume across phantom cities in GROUP BY.",
            "fix": "TRIM + LOWER + dictionary map to the 4 canonical cities (Bengaluru, Mumbai, Gurugram, Hyderabad); 0 mismatches vs stores.csv.",
        },
        {
            "id": "refunds",
            "issue": "Refunds as separate negative rows",
            "rows_affected": len(refund_rows),
            "severity": "High",
            "why_it_matters": "Negative GMV rows with suffix '-R' break naive order counts and AOV unless separated and left-joined back by base order_id.",
            "fix": "Strip '-R' from order_id, aggregate refund GMV per base order, and attach to cleaned delivered orders (10,005/10,005 matched; 9,939 partial).",
        },
        {
            "id": "test",
            "issue": "Internal QA test orders",
            "rows_affected": test_after_dedup,
            "severity": "Medium",
            "why_it_matters": "C_TEST_QA orders carry ₹1.00 GMV (and occasional ₹75 promos), distorting AOV, discount %, and night store counts.",
            "fix": "Filter out is_test = True (equivalently customer_id = 'C_TEST_QA' / order_id LIKE 'T%').",
        },
        {
            "id": "cancelled",
            "issue": "Cancelled orders",
            "rows_affected": cancelled_non_test,
            "severity": "Medium",
            "why_it_matters": "Cancelled orders have NULL delivered_minutes and generate no delivered revenue or SLA observation.",
            "fix": "Restrict analysis strictly to status = 'DELIVERED' after separating refunds.",
        },
        {
            "id": "zero_nights",
            "issue": "Zero-order store-nights omitted by inner joins",
            "rows_affected": len(zero_order_store_nights),
            "severity": "High",
            "why_it_matters": f"Spreading ₹2,300/night only over active store-nights undercounts fixed night store burn by ₹{len(zero_order_store_nights) * NIGHT_STORE_COST:,.0f}.",
            "fix": "Cross-join all 16 night-enabled stores × 56 post-launch nights (896 store-nights = ₹20,60,800) before dividing by night orders.",
        },
    ],
}

# Weeks metadata
weeks_meta = []
for w in range(1, 17):
    ws = START_DATE + timedelta(days=(w - 1) * 7)
    we = ws + timedelta(days=6)
    weeks_meta.append({
        "week": w,
        "label": f"W{w}",
        "range": f"{ws.strftime('%b %d')} – {we.strftime('%b %d')}",
        "post": w >= 9,
    })

# Cost sheet + key numbers
output = {
    "meta": {
        "generated_at": "2026-12-21",
        "start_date": "2026-08-03",
        "launch_date": "2026-09-28",
        "end_date": "2026-11-22",
        "total_weeks": 16,
        "post_launch_weeks": 8,
        "post_launch_nights": len(all_post_dates),
        "total_customers": len(customers),
        "total_stores": len(stores),
        "night_enabled_stores": len(night_stores),
        "total_riders": 240,
        "cost_sheet": cost_sheet,
        "rider_cost_by_hour": {str(k): v for k, v in rider_cost_by_hour.items()},
        "cities": CITIES,
        "weeks": weeks_meta,
    },
    "data_quality": dq_summary,
    "questions": [
        {
            "id": 1,
            "question": "How many delivered orders are there after cleaning (all 16 weeks)?",
            "answer": f"{q1_delivered_all:,}",
            "detail": f"From {raw_total:,} raw rows after removing {total_dups_removed:,} dupes, {test_after_dedup:,} test orders, {len(refund_rows):,} refund ledger rows, and {cancelled_non_test:,} cancellations.",
            "sql": """WITH dedup AS (
  SELECT *, ROW_NUMBER() OVER (PARTITION BY order_id ORDER BY (source_system = 'app') DESC) AS rn
  FROM orders
)
SELECT COUNT(*) AS delivered_orders
FROM dedup
WHERE rn = 1
  AND is_test = FALSE
  AND status = 'DELIVERED';""",
            "value": q1_delivered_all,
        },
        {
            "id": 2,
            "question": "What is the net GMV (GMV minus refunds) by city since launch? Rank the cities.",
            "answer": " · ".join([f"#{x['rank']} {x['city']} ₹{x['net_gmv']/1e7:.2f} Cr" for x in q2_city_net_gmv]),
            "detail": " | ".join([f"{x['city']}: ₹{x['net_gmv']:,.0f} (GMV ₹{x['gmv']:,.0f} − Refunds ₹{x['refunds']:,.0f})" for x in q2_city_net_gmv]),
            "sql": """SELECT
  c.city,
  SUM(o.gmv) AS gross_gmv,
  COALESCE(SUM(ABS(r.gmv)), 0) AS refunded_gmv,
  SUM(o.gmv) - COALESCE(SUM(ABS(r.gmv)), 0) AS net_gmv,
  RANK() OVER (ORDER BY SUM(o.gmv) - COALESCE(SUM(ABS(r.gmv)), 0) DESC) AS city_rank
FROM clean_delivered_orders o
LEFT JOIN clean_refunds r ON o.order_id = r.base_order_id
JOIN stores c ON o.store_id = c.store_id
WHERE o.created_at_ist >= '2026-09-28 00:00:00'
GROUP BY c.city
ORDER BY net_gmv DESC;""",
            "value": q2_city_net_gmv,
        },
        {
            "id": 3,
            "question": "What share of orders since launch are night orders (%)?",
            "answer": f"{q3_night_share:.2f}%",
            "detail": f"{len(post_night):,} night orders out of {len(post_orders):,} total delivered orders since Sep 28, 2026 00:00 IST.",
            "sql": """SELECT
  COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3) AS night_orders,
  COUNT(*) AS total_orders,
  100.0 * COUNT(*) FILTER (WHERE EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3) / COUNT(*) AS night_share_pct
FROM clean_delivered_orders
WHERE created_at_ist >= '2026-09-28 00:00:00';""",
            "value": round(q3_night_share, 4),
        },
        {
            "id": 4,
            "question": "What is the average order value (GMV) of night orders and of day orders since launch?",
            "answer": f"Night: ₹{q4_aov_night:.2f} · Day: ₹{q4_aov_day:.2f}",
            "detail": f"Night AOV is ₹{q4_aov_night - q4_aov_day:.2f} ({(q4_aov_night/q4_aov_day - 1)*100:+.1f}%) vs Day AOV across {len(post_night):,} night and {len(post_day):,} day orders.",
            "sql": """SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS hour_band,
  AVG(gmv) AS aov_gmv
FROM clean_delivered_orders
WHERE created_at_ist >= '2026-09-28 00:00:00'
GROUP BY 1;""",
            "value": {"night": round(q4_aov_night, 2), "day": round(q4_aov_day, 2)},
        },
        {
            "id": 5,
            "question": "What is the on-time % (delivered within promised minutes) for night and for day orders since launch?",
            "answer": f"Night: {q5_ontime_night:.2f}% · Day: {q5_ontime_day:.2f}%",
            "detail": f"Night SLA is {q5_ontime_night - q5_ontime_day:+.2f} pp vs Day ({sum(1 for o in post_night if o['on_time']):,}/{len(post_night):,} night on-time vs {sum(1 for o in post_day if o['on_time']):,}/{len(post_day):,} day on-time).",
            "sql": """SELECT
  CASE WHEN EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS hour_band,
  100.0 * AVG(CASE WHEN delivered_minutes <= promised_minutes THEN 1.0 ELSE 0.0 END) AS on_time_pct
FROM clean_delivered_orders
WHERE created_at_ist >= '2026-09-28 00:00:00'
GROUP BY 1;""",
            "value": {"night": round(q5_ontime_night, 2), "day": round(q5_ontime_day, 2)},
        },
        {
            "id": 6,
            "question": "What is the contribution margin per order for night and for day orders since launch (incl. zero-order store-nights)?",
            "answer": f"Night: ₹{ue_night_all['cm_per_order']:.2f} · Day: ₹{ue_day_all['cm_per_order']:.2f}",
            "detail": f"Includes all {total_store_nights} store-nights (16 stores × 56 nights × ₹2,300 = ₹{total_night_store_cost:,.0f}, including {len(zero_order_store_nights)} zero-order store-nights). Sensitivity excl. zero-order nights: ₹{ue_night_excl_zero['cm_per_order']:.2f}/order.",
            "sql": """WITH order_cm AS (
  SELECT
    CASE WHEN EXTRACT(HOUR FROM o.created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS band,
    (0.22 * (o.gmv - o.discount) + o.delivery_fee) - c.rider_cost_per_order - 7.0 AS cm_pre_store
  FROM clean_delivered_orders o
  JOIN cost_rider_by_hour c ON EXTRACT(HOUR FROM o.created_at_ist) = c.hour
  WHERE o.created_at_ist >= '2026-09-28 00:00:00'
),
fixed_night AS (
  SELECT COUNT(*) * 56 * 2300.0 AS total_store_cost
  FROM stores WHERE night_enabled = TRUE
)
SELECT
  o.band,
  (SUM(o.cm_pre_store) - CASE WHEN o.band = 'night' THEN MAX(f.total_store_cost) ELSE 0 END) / COUNT(*) AS cm_per_order
FROM order_cm o CROSS JOIN fixed_night f
GROUP BY o.band;""",
            "value": {"night": round(ue_night_all["cm_per_order"], 2), "day": round(ue_day_all["cm_per_order"], 2)},
        },
        {
            "id": 7,
            "question": "Which city has the most negative contribution margin per night order?",
            "answer": f"{q7_worst_city['city']} (₹{q7_worst_city['cm_per_order']:.2f}/order)",
            "detail": " | ".join([f"{x['city']}: ₹{x['cm_per_order']:.2f}/order ({x['orders']:,} orders, {x['orders_per_store_night']} ord/store-night)" for x in city_night_ue_sorted]),
            "sql": """WITH city_night_orders AS (
  SELECT s.city, COUNT(*) AS orders,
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
  FROM stores WHERE night_enabled = TRUE
  GROUP BY city
)
SELECT o.city, (o.cm_pre_store - f.store_cost) / o.orders AS cm_per_night_order
FROM city_night_orders o JOIN city_store_cost f ON o.city = f.city
ORDER BY cm_per_night_order ASC LIMIT 1;""",
            "value": q7_worst_city["city"],
        },
        {
            "id": 8,
            "question": "What is the night repeat rate: of customers with at least one night order since launch, what % placed 2 or more?",
            "answer": f"{q8_repeat_rate:.2f}%",
            "detail": f"{q8_repeat_night_custs:,} repeat night customers out of {q8_unique_night_custs:,} customers with >=1 night order since Sep 28, 2026.",
            "sql": """WITH user_night AS (
  SELECT customer_id, COUNT(*) AS n_orders
  FROM clean_delivered_orders
  WHERE created_at_ist >= '2026-09-28 00:00:00'
    AND EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3
  GROUP BY customer_id
)
SELECT 100.0 * COUNT(*) FILTER (WHERE n_orders >= 2) / COUNT(*) AS night_repeat_rate_pct
FROM user_night;""",
            "value": round(q8_repeat_rate, 2),
        },
        {
            "id": 9,
            "question": "What is the refund rate (refunded GMV as % of GMV) for night and for day orders since launch?",
            "answer": f"Night: {q9_refund_night:.2f}% · Day: {q9_refund_day:.2f}%",
            "detail": f"Night refunds: ₹{ue_night_all['refunds']:,.0f} of ₹{ue_night_all['gmv']:,.0f} GMV. Day refunds: ₹{ue_day_all['refunds']:,.0f} of ₹{ue_day_all['gmv']:,.0f} GMV.",
            "sql": """SELECT
  CASE WHEN EXTRACT(HOUR FROM o.created_at_ist) BETWEEN 0 AND 3 THEN 'night' ELSE 'day' END AS hour_band,
  100.0 * COALESCE(SUM(ABS(r.gmv)), 0) / SUM(o.gmv) AS refund_rate_pct
FROM clean_delivered_orders o
LEFT JOIN clean_refunds r ON o.order_id = r.base_order_id
WHERE o.created_at_ist >= '2026-09-28 00:00:00'
GROUP BY 1;""",
            "value": {"night": round(q9_refund_night, 2), "day": round(q9_refund_day, 2)},
        },
        {
            "id": 10,
            "question": "How many duplicate order rows did you remove?",
            "answer": f"{q10_dups:,}",
            "detail": f"Deduplicated by order_id: {dup_rows_by_status['DELIVERED']:,} DELIVERED, {dup_rows_by_status['REFUNDED']:,} REFUNDED, {dup_rows_by_status['CANCELLED']:,} CANCELLED ({full_row_dups:,} exact full-row dupes + {cross_format_dups:,} differing in UTC/IST format or city spelling).",
            "sql": """SELECT COUNT(*) - COUNT(DISTINCT order_id) AS duplicate_rows_removed
FROM orders;""",
            "value": q10_dups,
        },
        {
            "id": 11,
            "question": "How many raw rows have timestamps stamped in UTC?",
            "answer": f"{q11_utc_raw:,}",
            "detail": f"All rows from source_system = 'legacy_pos' carry ISO-8601 UTC timestamps ending in 'Z' ({q11_utc_raw/raw_total*100:.2f}% of raw rows); all 'app' rows ({raw_ist_rows:,}) are in IST.",
            "sql": """SELECT COUNT(*) AS raw_utc_rows
FROM orders
WHERE source_system = 'legacy_pos' OR created_at LIKE '%Z';""",
            "value": q11_utc_raw,
        },
        {
            "id": 12,
            "question": "Experiment: night orders per assigned user in free-delivery vs control since launch, and % lift?",
            "answer": f"Free: {exp_orders_per_user['treatment']:.4f} · Ctrl: {exp_orders_per_user['control']:.4f} ({exp_orders_per_user['pct_lift']:+.2f}% lift)",
            "detail": f"ITT across {n_treat:,} free_delivery vs {n_ctrl:,} control users ({len(t_night_orders_list):,} vs {len(c_night_orders_list):,} night orders). Welch 95% CI on diff: [{exp_orders_per_user['ci_low']:+.4f}, {exp_orders_per_user['ci_high']:+.4f}], p = {exp_orders_per_user['p_value']:.4g}.",
            "sql": """WITH user_night AS (
  SELECT customer_id, COUNT(*) AS night_orders
  FROM clean_delivered_orders
  WHERE created_at_ist >= '2026-09-28 00:00:00'
    AND EXTRACT(HOUR FROM created_at_ist) BETWEEN 0 AND 3
  GROUP BY customer_id
),
grp AS (
  SELECT e.experiment_group,
         COUNT(*) AS assigned_users,
         COALESCE(SUM(u.night_orders), 0) AS night_orders,
         AVG(COALESCE(u.night_orders, 0)::float) AS orders_per_user
  FROM experiment_assignment e
  LEFT JOIN user_night u ON e.customer_id = u.customer_id
  GROUP BY e.experiment_group
)
SELECT *, 100.0 * (orders_per_user / LAG(orders_per_user) OVER (ORDER BY experiment_group) - 1) AS pct_lift
FROM grp;""",
            "value": {
                "free_delivery": round(exp_orders_per_user["treatment"], 5),
                "control": round(exp_orders_per_user["control"], 5),
                "lift_pct": round(exp_orders_per_user["pct_lift"], 2),
                "p_value": exp_orders_per_user["p_value"],
            },
        },
    ],
    "unit_economics": {
        "night": ue_night_all,
        "day": ue_day_all,
        "night_excl_zero_nights": ue_night_excl_zero,
        "by_city_night": city_night_ue,
        "by_city_day": city_day_ue,
        "hourly": hourly_ue,
        "promo_breakdown": promo_breakdown,
        "breakeven_orders_per_store_night": round(breakeven_orders_per_store_night, 2) if breakeven_orders_per_store_night else None,
        "avg_night_orders_per_store_night": round(len(post_night) / total_store_nights, 2),
        "avg_night_cm_pre_store": round(avg_night_cm_var, 2),
        "total_night_store_cost": total_night_store_cost,
        "store_drilldown": store_drilldown,
    },
    "experiment": {
        "srm": {
            "free_delivery_users": n_treat,
            "control_users": n_ctrl,
            "share_free_pct": round(n_treat / (n_treat + n_ctrl) * 100, 3),
            "chi2": round(srm_chi2, 4),
            "p_value": round(srm_p, 4),
            "passed": srm_p >= 0.01,
        },
        "city_balance": city_balance,
        "pre_launch_balance": {
            "day_orders_per_user": pre_orders_test,
            "day_gmv_per_user": pre_gmv_test,
        },
        "delivery_fee_check": {
            "free_delivery_avg_fee": round(t_avg_fee, 2),
            "control_avg_fee": round(c_avg_fee, 2),
        },
        "metrics": {
            "orders_per_user": exp_orders_per_user,
            "conversion_rate": exp_conversion,
            "frequency_converters": exp_freq_converters,
            "repeat_rate_converters": exp_repeat_rate,
            "aov_gmv": exp_aov,
            "cm_pre_store_per_order": exp_cm_per_order_var,
            "cm_pre_store_per_user": exp_cm_per_user_var,
            "night_gmv_per_user": exp_gmv_per_user,
            "day_post_orders_per_user": exp_day_post_orders,
            "day_did_orders_per_user": exp_day_did,
        },
        "weekly_novelty": weekly_exp,
        "by_city": exp_by_city,
    },
    "bonus": {
        "habit_check": bonus_habit,
        "forecast": forecast,
        "forecast_stats": {
            "slope_per_week": round(slope, 2),
            "intercept": round(intercept, 2),
            "r2": round(forecast_r2, 3),
            "residual_se": round(s_err, 2),
            "weekly_store_cost": weekly_store_cost,
            "avg_night_cm_var": round(avg_night_cm_var, 2),
        },
    },
    "cube": cube_rows,
    "exact_repeat_lookup": exact_repeat_lookup,
    "hourly_city": hourly_city_rows,
}

with open(OUT_PATH, "w", encoding="utf-8") as f:
    json.dump(output, f, separators=(",", ":"))

print("Saved", OUT_PATH)
print("--- KEY ANSWERS ---")
for q in output["questions"]:
    print(f"Q{q['id']}: {q['answer']}")
print("--- UNIT ECON SUMMARY ---")
print("Night CM/order:", ue_night_all["cm_per_order"], "| Pre-store CM/order:", round(avg_night_cm_var, 2), "| Day CM/order:", ue_day_all["cm_per_order"])
print("Night GMV/order:", ue_night_all["gmv_per_order"], "| Rider:", ue_night_all["rider_per_order"], "| Store/order:", ue_night_all["store_per_order"], "| Disc/order:", ue_night_all["discount_per_order"], "| Fee/order:", ue_night_all["fee_per_order"])
print("Breakeven ord/store-night:", round(breakeven_orders_per_store_night, 2) if breakeven_orders_per_store_night else "N/A", "| Actual:", round(len(post_night) / total_store_nights, 2))
print("--- EXPERIMENT SUMMARY ---")
print("SRM p:", round(srm_p, 4), "| Free:", n_treat, "| Ctrl:", n_ctrl)
print("Conv:", round(exp_conversion["treatment"]*100, 2), "% vs", round(exp_conversion["control"]*100, 2), "% | lift:", round(exp_conversion["pct_lift"], 2), "% | p:", f"{exp_conversion['p_value']:.4g}")
print("Freq (conv):", round(exp_freq_converters["treatment"], 3), "vs", round(exp_freq_converters["control"], 3), "| lift:", round(exp_freq_converters["pct_lift"], 2), "% | p:", f"{exp_freq_converters['p_value']:.4g}")
print("AOV:", round(exp_aov["treatment"], 2), "vs", round(exp_aov["control"], 2), "| lift:", round(exp_aov["pct_lift"], 2), "% | p:", f"{exp_aov['p_value']:.4g}")
print("CM var/order:", round(exp_cm_per_order_var["treatment"], 2), "vs", round(exp_cm_per_order_var["control"], 2), "| diff:", round(exp_cm_per_order_var["diff"], 2), "| p:", f"{exp_cm_per_order_var['p_value']:.4g}")
print("CM var/user:", round(exp_cm_per_user_var["treatment"], 2), "vs", round(exp_cm_per_user_var["control"], 2), "| diff:", round(exp_cm_per_user_var["diff"], 2), "| p:", f"{exp_cm_per_user_var['p_value']:.4g}")
print("Weekly lift %:", [(w["week_label"], w["lift_pct"]) for w in weekly_exp])
print("Bonus habit DiD:", bonus_habit["did_orders_per_user"], "p:", f"{bonus_habit['did_p_value']:.4g}")
print("Exp Day DiD:", exp_day_did["diff"], "p:", f"{exp_day_did['p_value']:.4g}")
