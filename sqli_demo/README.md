# SQL Injection PoC — StayUnsafe booking app

Reproducible demo for the SQL injection part of the project
(<https://github.com/wyroxx/booking-vuln>). One script runs four attacks against
a running instance and prints `EXPLOITED` or `BLOCKED` for each, so the same tool
shows both the vulnerability and the fix.

## Attacks covered

1. Classic SQLi — authentication bypass (`x' OR 1=1 --`)
2. Classic SQLi — UNION dump of the `Users` table (steals password hashes)
3. Blind SQLi — boolean-based extraction via the login success/failure oracle
4. Stacked-query SQLi — arbitrary write through booking creation (`executescript`)

## Setup

```bash
# vulnerable build
git clone https://github.com/wyroxx/booking-vuln.git && cd booking-vuln
git checkout vulnerable
docker compose up --build --wait -d                       # http://127.0.0.1:8080
docker compose exec web flask --app app create-user anna   # password: hotel-demo
docker compose exec web flask --app app create-user boris  # password: hotel-demo
```

Create the same two accounts on the defended build (branch `main`, a second port)
to see the attacks blocked.

## Run

```bash
python3 sqli_poc.py --base-url http://127.0.0.1:8080     # vulnerable -> 4/4 exploited
python3 sqli_poc.py --base-url http://127.0.0.1:8081     # main       -> 0/4 blocked

# extract more of the hash in the blind test:
python3 sqli_poc.py --base-url http://127.0.0.1:8080 --blind-chars 64
```

Needs only Python 3 (standard library). For the local, educational lab only.
