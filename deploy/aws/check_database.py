"""Checks indexes and recorded sign-in addresses. Prints no secrets. Reads the address from AWS."""
import subprocess, sys
import pymongo
url = subprocess.run(["aws", "ssm", "get-parameter", "--name", "/immortal/mongo_url", "--with-decryption", "--query", "Parameter.Value",
                      "--output", "text", "--profile", sys.argv[1], "--region", "us-east-1"], capture_output=True, text=True, check=True).stdout.strip()
db = pymongo.MongoClient(url)["immortal"]
total = 0
for name in sorted(db.list_collection_names()):
    idx = db[name].index_information()
    total += len(idx) - 1
    print(name, db[name].estimated_document_count(), "unique:", [k for k, v in idx.items() if v.get("unique")])
print("indexes", total)
print("sign-in keys", [a["key"] for a in db.auth_attempts.find({}, {"key": 1})])
