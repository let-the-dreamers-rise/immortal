"""Copy the Immortal database from one MongoDB-compatible host to another.

    SOURCE_URL=... SOURCE_DB=... TARGET_URL=... TARGET_DB=immortal \
        python copy_database.py            # counts only, writes nothing
        python copy_database.py --write    # copies, then compares every document

It only reads from the source. It refuses a target that already holds data:
run it before the new server starts for the first time, because the server
fills an empty database with practices and lineages of its own.
Needs: pip install "pymongo>=4.9,<5"
"""

import argparse
import os
import sys

from pymongo import MongoClient

BATCH = 200


def collections(db):
    return sorted(n for n in db.list_collection_names() if not n.startswith("system."))


def copy(source, target):
    batch = []
    for doc in source.find({}, batch_size=BATCH):
        batch.append(doc)
        if len(batch) == BATCH:
            target.insert_many(batch)
            batch = []
    if batch:
        target.insert_many(batch)


def differences(source, target):
    """How many source documents are missing from the target or changed there."""
    copied = {d["_id"]: d for d in target.find({})}
    return sum(1 for d in source.find({}) if copied.get(d["_id"]) != d)


def main():
    parser = argparse.ArgumentParser(description="Copy the Immortal database.")
    parser.add_argument("--write", action="store_true", help="copy; without it, only count")
    args = parser.parse_args()
    source = MongoClient(os.environ["SOURCE_URL"], serverSelectionTimeoutMS=20000)[os.environ["SOURCE_DB"]]
    target = MongoClient(os.environ["TARGET_URL"], serverSelectionTimeoutMS=20000)[os.environ["TARGET_DB"]]

    names = collections(source)
    if not names:
        sys.exit("The source database is empty. Check SOURCE_DB before going on.")
    for name in names:
        print(f"{name}: {sum(1 for _ in source[name].find({}, {'_id': 1}))} documents")

    held = [n for n in collections(target) if target[n].find_one({}, {"_id": 1})]
    if held:
        sys.exit(f"Stopped: the target already holds data in {', '.join(held)}. Nothing was written.")
    if not args.write:
        print("Nothing written. Run again with --write to copy.")
        return

    wrong = 0
    for name in names:
        copy(source[name], target[name])
        bad = differences(source[name], target[name])
        wrong += bad
        print(f"{name}: {'copied and checked' if not bad else f'{bad} documents differ'}")
    if wrong:
        sys.exit("Some documents differ. If the old server was running, stop it, empty the target and copy again.")


if __name__ == "__main__":
    main()
