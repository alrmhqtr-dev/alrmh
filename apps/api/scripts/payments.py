"""Checks for the SADAD details kept in the admin (Settings > Online payments).

Same setup as regress.py, plus SETTINGS_KEY on the API (32 characters or more).
Overwrites the saved SADAD details, so never run it against a real shop.

    API=http://localhost:4000 python3 apps/api/scripts/payments.py
"""
import json, os, sys, time

sys.path.insert(0, os.path.dirname(__file__))
from regress_lib import ADMIN_PASSWORD, call, check, failures, sql, staff  # noqa: E402

PATH = "/admin/payments/sadad"
TEST_KEY, LIVE_KEY = "tEst+Key/0001AbCd", "l1ve+Key/0002WxYz"
owner = staff()
run = str(int(time.time()))[-6:]
sql("delete from payment_gateways")


def save(token=owner, password=ADMIN_PASSWORD, **body):
    s, r, _ = call("PATCH", PATH, {**body, "password": password}, token)
    return s, r


pw = "manager-pass-2026"
call("POST", "/admin/staff", {"email": f"mgr{run}@alrmh.qa", "name": "Manager", "role": "manager", "password": pw}, owner)
manager = staff(f"mgr{run}@alrmh.qa", pw)
check("access: signed out is refused", call("GET", PATH)[0] == 401)
check("access: a manager can't see or change them", call("GET", PATH, token=manager)[0] == 403 and save(manager, pw, merchant_id="7015085")[0] == 403)

s, r, _ = call("GET", PATH, token=owner)
check("empty: nothing saved, test mode, storage ready", s == 200 and r["mode"] == "test" and not r["test"]["saved"] and not r["live"]["saved"] and r["storage_ready"] is True, r)

s, r = save(password="wrong", merchant_id="7015085")
check("password: a wrong one changes nothing", s == 400 and r.get("code") == "wrong_password" and sql("select count(*) from payment_gateways") == "0", r)
s, r = save(merchant_id="70A")
check("input: a merchant ID with letters is refused", r.get("code") == "invalid_merchant_id", r)
s, r = save(website="not a domain")
check("input: a website that isn't a domain is refused", r.get("code") == "invalid_website", r)
s, r = save(test_key="has space inside")
check("input: a key with spaces is refused", r.get("code") == "invalid_secret_key", r)

s, r = save(merchant_id="7015085", website="https://App.alrmh.qa/", test_key=TEST_KEY)
check("save: details and the test key; the website becomes the bare domain", s == 200 and r["merchant_id"] == "7015085" and r["website"] == "app.alrmh.qa" and r["test"]["last4"] == "AbCd" and r["test"]["readable"], r)
s, r = save(mode="live")
check("live: refused without a live key", s == 400 and r.get("code") == "live_not_ready", r)
s, r = save(live_key=TEST_KEY)
check("live: the test key again is refused", r.get("code") == "same_keys", r)
s, r = save(live_key=LIVE_KEY, mode="live")
check("live: on once its key is saved", s == 200 and r["mode"] == "live" and r["live"]["last4"] == "WxYz", r)
s, r = save(live_key=None)
check("live: its key can't be removed while in use", r.get("code") == "live_not_ready", r)
s, r = save(merchant_id="7015086")
check("save: leaving the keys out keeps them", s == 200 and r["test"]["saved"] and r["live"]["saved"] and r["merchant_id"] == "7015086", r)

dump = sql("select row_to_json(p) from payment_gateways p") + sql("select json_agg(data) from audit_log where entity = 'online_payments'") + json.dumps(call("GET", PATH, token=owner)[1])
check("secrecy: no key in the database, the activity log or the response", TEST_KEY not in dump and LIVE_KEY not in dump and "(changed)" in dump)
sql("update payment_gateways set live_key = test_key")
check("secrecy: a key moved into the other's place can't be read", call("GET", PATH, token=owner)[1]["live"]["readable"] is False)

s, r = save(mode="test", live_key=None, test_key=None)
check("remove: both keys go, back in test mode", s == 200 and r["mode"] == "test" and not r["live"]["saved"] and not r["test"]["saved"] and r["test"]["last4"] is None, r)

print()
if failures:
    print(f"{len(failures)} check(s) failed:", *failures, sep="\n  ")
    sys.exit(1)
print("all payment settings checks passed")
