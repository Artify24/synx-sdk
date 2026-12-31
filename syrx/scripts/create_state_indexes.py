"""Create MongoDB indexes for Aegis Phase 1 durable runtime collections."""

from __future__ import annotations

import argparse
import os

from syrx.packages.runtime.stores.mongo_checkpointer import MongoCheckpointSaver
from syrx.packages.runtime.stores.mongo_parked_ledger import MongoParkedLedger, create_mongo_database
from syrx.packages.runtime.stores.mongo_pending_hitl import MongoPendingHitlStore
from syrx.packages.runtime.stores.mongo_transcript import MongoSessionTranscript
from syrx.packages.runtime.stores.telemetry_outbox import MongoTelemetryOutboxStore


def ensure_all_state_indexes(mongo_uri: str, db_name: str = "aegis_runtime") -> None:
    """Create all unique, query, and TTL indexes for Aegis Phase 1 collections."""
    db = create_mongo_database(mongo_uri, db_name=db_name)
    MongoParkedLedger(db["aegis_parked_batches"], auto_index=True)
    MongoPendingHitlStore(db["aegis_pending_hitl"], auto_index=True)
    MongoSessionTranscript(db["aegis_transcript_events"], auto_index=True)
    MongoTelemetryOutboxStore(db["aegis_telemetry_outbox"], auto_index=True)
    MongoCheckpointSaver(db, auto_index=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Create MongoDB indexes for Aegis runtime state.")
    parser.add_argument(
        "--mongo-uri",
        default=os.getenv("AEGIS_MONGO_URI") or os.getenv("AEGIS_STATE_URL") or "mongodb://localhost:27017",
    )
    parser.add_argument("--db-name", default=os.getenv("AEGIS_MONGO_DB", "aegis_runtime"))
    args = parser.parse_args()
    ensure_all_state_indexes(args.mongo_uri, db_name=args.db_name)
    print(f"Created Aegis state indexes in MongoDB database '{args.db_name}'.")


if __name__ == "__main__":
    main()
